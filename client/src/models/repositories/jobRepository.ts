import {
  supabase,
  isSupabaseConfigured,
  NESTED_USER_SELECT,
  fetchAllSupabasePages,
} from '../../core/supabaseClient';
import { mapJob, mapJobAssignment, mapJobDeliverable, mapCampaign } from '../mappers';
import { userRepository } from './userRepository';
import type { Job, JobAssignment, JobMediaDeliverable, Campaign } from '../entities';
import { AppError } from '../../core/errors';

export const LEADERBOARD_REALTIME_CHANNEL = 'uth_leaderboard_realtime';
export const LEADERBOARD_UPDATED_EVENT = 'LEADERBOARD_UPDATED';
export const LEADERBOARD_WINDOW_EVENT = 'uth-leaderboard-updated';

/**
 * Danh sách cột an toàn của job_assignments (không đọc trực tiếp cột daily_pay để khớp phân quyền cột DB).
 * Cột daily_pay được bổ sung qua RPC get_visible_assignment_pays (chỉ trả về cho Admin hoặc chính chủ).
 */
export const JOB_ASSIGNMENT_SAFE_SELECT =
  'id, job_id, user_id, role, role_title, status, check_in_at, check_in_location, check_in_proof_url, check_out_at, check_out_location, check_out_proof_url, completed_at, is_super_admin_override, is_active, created_at, updated_at';

async function fetchVisibleAssignmentPayMap(assignmentIds: string[]): Promise<Map<string, number>> {
  const payMap = new Map<string, number>();
  const uniqueIds = Array.from(new Set(assignmentIds.filter(Boolean)));
  if (uniqueIds.length === 0 || !isSupabaseConfigured) return payMap;

  const CHUNK_SIZE = 500;
  for (let i = 0; i < uniqueIds.length; i += CHUNK_SIZE) {
    const chunk = uniqueIds.slice(i, i + CHUNK_SIZE);
    const { data, error } = await supabase.rpc('get_visible_assignment_pays', {
      p_assignment_ids: chunk,
    });
    if (error) {
      // Tương thích ngược nếu môi trường chưa chạy migration 005
      const code = String((error as any)?.code || '');
      const msg = String(error.message || '');
      if (code === 'PGRST202' || msg.includes('Could not find the function')) {
        return payMap;
      }
      throw error;
    }
    if (Array.isArray(data)) {
      for (const row of data as Array<{ id: string; daily_pay: number }>) {
        if (row?.id) {
          payMap.set(row.id, Number(row.daily_pay) || 0);
        }
      }
    }
  }
  return payMap;
}

function emitLeaderboardRealtimeSignal() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(LEADERBOARD_WINDOW_EVENT));
  }
  if (!isSupabaseConfigured) return;
  try {
    const existing = supabase
      .getChannels()
      .find(
        (ch) =>
          ch.topic === `realtime:${LEADERBOARD_REALTIME_CHANNEL}` ||
          ch.topic === LEADERBOARD_REALTIME_CHANNEL
      );
    if (existing) {
      void existing.send({
        type: 'broadcast',
        event: LEADERBOARD_UPDATED_EVENT,
        payload: { ts: Date.now() },
      });
      return;
    }
    const tempChannel = supabase.channel(LEADERBOARD_REALTIME_CHANNEL);
    tempChannel.subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        void tempChannel
          .send({
            type: 'broadcast',
            event: LEADERBOARD_UPDATED_EVENT,
            payload: { ts: Date.now() },
          })
          .finally(() => {
            void supabase.removeChannel(tempChannel);
          });
      }
    });
  } catch {
    // Ignore realtime broadcast errors so mutations never fail
  }
}

export const jobRepository = {
  findJobs: async (params?: {
    month?: number;
    year?: number;
    date?: string;
    campaignId?: string;
    userId?: string;
  }): Promise<Job[]> => {
    const selectClause = `
        *,
        campaign:campaigns(*),
        assignments:job_assignments(
          ${JOB_ASSIGNMENT_SAFE_SELECT},
          user:users(${NESTED_USER_SELECT})
        ),
        device_assignments(
          *,
          device:devices(*),
          operator:users(${NESTED_USER_SELECT})
        ),
        deliverables:job_media_deliverables(
          *,
          editor:users(${NESTED_USER_SELECT})
        )
      `;

    const data = await fetchAllSupabasePages((from, to) => {
      let query = supabase
        .from('jobs')
        .select(selectClause)
        .eq('is_active', true);

      if (params?.month && params?.year) {
        const lastDay = new Date(params.year, params.month, 0).getDate();
        const startDate = `${params.year}-${String(params.month).padStart(2, '0')}-01`;
        const endDate = `${params.year}-${String(params.month).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
        query = query.gte('date', startDate).lte('date', endDate);
      }

      if (params?.date) {
        query = query.eq('date', params.date);
      }

      if (params?.campaignId) {
        query = query.eq('campaign_id', params.campaignId);
      }

      return query.order('date', { ascending: false }).range(from, to);
    });

    let jobs = data || [];
    if (params?.userId) {
      jobs = jobs.filter((job: any) =>
        job.assignments?.some((a: any) => a.user_id === params.userId && a.is_active !== false) ||
        job.device_assignments?.some((da: any) => da.operator_id === params.userId && da.is_active !== false)
      );
    }

    const needsDirectory = jobs.some(
      (j: any) =>
        j.assignments?.some((a: any) => !a.user && a.user_id) ||
        j.device_assignments?.some((da: any) => !da.operator && da.operator_id) ||
        j.deliverables?.some((d: any) => !d.editor && d.editor_id)
    );
    const allAssignmentIds: string[] = [];
    for (const j of jobs as any[]) {
      for (const a of j.assignments || []) {
        if (a?.id) allAssignmentIds.push(a.id);
      }
    }

    const [dirMap, payMap] = await Promise.all([
      needsDirectory ? userRepository.getDirectoryMap() : Promise.resolve(new Map()),
      fetchVisibleAssignmentPayMap(allAssignmentIds),
    ]);

    return jobs.map((job: any) => {
      const mapped = mapJob(job);
      if (payMap.size > 0) {
        mapped.assignments = mapped.assignments.map((a) =>
          payMap.has(a.id) ? { ...a, dailyPay: payMap.get(a.id)! } : a
        );
      }
      if (dirMap.size > 0) {
        mapped.assignments = mapped.assignments.map((a) => ({
          ...a,
          user: a.user || dirMap.get(a.userId),
        }));
        mapped.deviceAssignments = mapped.deviceAssignments.map((da) => ({
          ...da,
          operator: da.operator || dirMap.get(da.operatorId),
        }));
        if (mapped.deliverables) {
          mapped.deliverables = mapped.deliverables.map((d) => ({
            ...d,
            editor: d.editor || (d.editorId ? dirMap.get(d.editorId) : undefined),
          }));
        }
      }
      return mapped;
    });
  },

  findCampaigns: async (): Promise<Campaign[]> => {
    const { data, error } = await supabase
      .from('campaigns')
      .select('*')
      .eq('is_active', true)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return (data || []).map(mapCampaign);
  },

  insertCampaign: async (payload: {
    name: string;
    description?: string | null;
    start_date?: string | null;
    end_date?: string | null;
  }): Promise<Campaign> => {
    const { data, error } = await supabase
      .from('campaigns')
      .insert({ ...payload, is_active: true })
      .select()
      .single();

    if (error) throw error;
    return mapCampaign(data);
  },

  deleteCampaignById: async (id: string): Promise<void> => {
    const { error } = await supabase.from('campaigns').delete().eq('id', id);
    if (error) throw error;
  },

  insertJob: async (payload: {
    date: string;
    end_date?: string | null;
    title: string;
    description?: string | null;
    location?: string | null;
    shift_time?: string | null;
    campaign_id?: string | null;
    drive_folder_url?: string | null;
    level?: string | null;
    max_participants?: number | null;
    department?: string | null;
  }): Promise<Job> => {
    const { data, error } = await supabase
      .from('jobs')
      .insert({ ...payload, is_active: true })
      .select()
      .single();

    if (error) {
      if (
        (error as any).code === '23505' ||
        error.message?.includes('duplicate key') ||
        error.message?.includes('idx_jobs_unique')
      ) {
        throw new AppError(
          `Job "${payload.title}" đã được một người khác tạo vào ngày này trên hệ thống! Vui lòng tải lại trang.`,
          'JOB_ALREADY_EXISTS',
          409
        );
      }
      throw error;
    }

    emitLeaderboardRealtimeSignal();
    return mapJob(data);
  },

  findJobById: async (id: string): Promise<Job | null> => {
    const { data, error } = await supabase
      .from('jobs')
      .select(`
        *,
        campaign:campaigns(*),
        assignments:job_assignments(
          ${JOB_ASSIGNMENT_SAFE_SELECT},
          user:users(${NESTED_USER_SELECT})
        ),
        device_assignments(
          *,
          device:devices(*),
          operator:users(${NESTED_USER_SELECT})
        ),
        deliverables:job_media_deliverables(
          *,
          editor:users(${NESTED_USER_SELECT})
        )
      `)
      .eq('id', id)
      .single();

    if (error || !data) return null;
    const mapped = mapJob(data);
    const ids = mapped.assignments.map((a) => a.id).filter(Boolean);
    if (ids.length > 0) {
      const payMap = await fetchVisibleAssignmentPayMap(ids);
      if (payMap.size > 0) {
        mapped.assignments = mapped.assignments.map((a) =>
          payMap.has(a.id) ? { ...a, dailyPay: payMap.get(a.id)! } : a
        );
      }
    }
    return mapped;
  },

  updateJobById: async (
    id: string,
    payload: {
      date?: string;
      title?: string;
      end_date?: string | null;
      description?: string | null;
      location?: string | null;
      shift_time?: string | null;
      campaign_id?: string | null;
      drive_folder_url?: string | null;
      level?: string | null;
      max_participants?: number | null;
      department?: string | null;
      status?: string | null;
      is_active?: boolean;
    }
  ): Promise<Job> => {
    const { data, error } = await supabase
      .from('jobs')
      .update(payload)
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    emitLeaderboardRealtimeSignal();
    return mapJob(data);
  },

  deleteJobById: async (id: string): Promise<void> => {
    const { error } = await supabase.from('jobs').delete().eq('id', id);
    if (error) {
      if (error.message?.includes('Không thể xóa Job') || (error as any).code === 'P0001') {
        throw new AppError(
          'Không thể xóa Job vì đã có nhân sự hoàn thành công việc được duyệt!',
          'JOB_HAS_COMPLETED_ASSIGNMENTS',
          400
        );
      }
      throw error;
    }
    emitLeaderboardRealtimeSignal();
  },

  joinWithDevice: async (payload: {
    jobId: string;
    userId: string;
    role: string;
    roleTitle?: string;
    deviceId: string;
    dailyPay: number;
  }): Promise<string> => {
    const { data, error } = await supabase.rpc('join_job_with_device', {
      p_job_id: payload.jobId,
      p_user_id: payload.userId,
      p_role: payload.role,
      p_role_title: payload.roleTitle || null,
      p_device_id: payload.deviceId,
      p_daily_pay: payload.dailyPay,
    });
    if (error || !data) {
      if (error?.code === 'P0001' || error?.code === '23505') {
        const reason = error.code === '23505'
          ? 'Phân công hoặc thiết bị đã được đăng ký.'
          : error.message;
        throw new AppError(`Không thể đăng ký Job kèm thiết bị. ${reason} Chưa lưu lượt đăng ký này.`);
      }
      throw new AppError('Chưa xác nhận được kết quả đăng ký Job và thiết bị. Vui lòng tải lại để kiểm tra.');
    }
    emitLeaderboardRealtimeSignal();
    return data;
  },

  insertAssignment: async (payload: {
    job_id: string;
    user_id: string;
    role: string;
    role_title?: string | null;
    daily_pay?: number;
    status?: string;
  }): Promise<JobAssignment> => {
    const { data: existing } = await supabase
      .from('job_assignments')
      .select('id')
      .eq('job_id', payload.job_id)
      .eq('user_id', payload.user_id)
      .eq('is_active', true)
      .maybeSingle();

    if (existing) {
      throw new AppError(
        'Nhân sự này đã được phân công trong Job này rồi!',
        'ASSIGNMENT_ALREADY_EXISTS',
        409
      );
    }

    const { data, error } = await supabase
      .from('job_assignments')
      .insert({ ...payload, is_active: true })
      .select(JOB_ASSIGNMENT_SAFE_SELECT)
      .single();

    if (error) throw error;
    emitLeaderboardRealtimeSignal();
    const mapped = mapJobAssignment(data);
    const payMap = await fetchVisibleAssignmentPayMap([mapped.id]);
    if (payMap.has(mapped.id)) {
      mapped.dailyPay = payMap.get(mapped.id)!;
    }
    return mapped;
  },

  findAssignmentById: async (id: string): Promise<JobAssignment | null> => {
    const { data, error } = await supabase
      .from('job_assignments')
      .select(JOB_ASSIGNMENT_SAFE_SELECT)
      .eq('id', id)
      .maybeSingle();

    if (error) throw error;
    if (!data) return null;
    const mapped = mapJobAssignment(data);
    const payMap = await fetchVisibleAssignmentPayMap([mapped.id]);
    if (payMap.has(mapped.id)) {
      mapped.dailyPay = payMap.get(mapped.id)!;
    }
    return mapped;
  },

  updateAssignmentById: async (id: string, payload: Record<string, any>): Promise<JobAssignment> => {
    const { data, error } = await supabase
      .from('job_assignments')
      .update(payload)
      .eq('id', id)
      .select(JOB_ASSIGNMENT_SAFE_SELECT)
      .single();

    if (error) throw error;
    emitLeaderboardRealtimeSignal();
    const mapped = mapJobAssignment(data);
    const payMap = await fetchVisibleAssignmentPayMap([mapped.id]);
    if (payMap.has(mapped.id)) {
      mapped.dailyPay = payMap.get(mapped.id)!;
    }
    return mapped;
  },

  deleteAssignmentById: async (id: string): Promise<void> => {
    const { data, error } = await supabase
      .from('job_assignments')
      .delete()
      .eq('id', id)
      .select('id');
    if (error) throw error;
    if (!data || data.length === 0) {
      throw new AppError(
        'Không thể xóa phân công (có thể đã được duyệt hoặc bạn không có quyền)!',
        'DELETE_FORBIDDEN',
        403
      );
    }
    emitLeaderboardRealtimeSignal();
  },

  findDeliverablesByJob: async (jobId: string): Promise<JobMediaDeliverable[]> => {
    const { data, error } = await supabase
      .from('job_media_deliverables')
      .select('*')
      .eq('job_id', jobId)
      .eq('is_active', true)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return (data || []).map(mapJobDeliverable);
  },

  insertDeliverable: async (payload: {
    job_id: string;
    title: string;
    drive_url: string;
    editor_id?: string | null;
    status?: string;
    published_url?: string | null;
    notes?: string | null;
  }): Promise<JobMediaDeliverable> => {
    const { data, error } = await supabase
      .from('job_media_deliverables')
      .insert({ ...payload, is_active: true })
      .select()
      .single();

    if (error) throw error;
    return mapJobDeliverable(data);
  },

  updateDeliverableById: async (
    id: string,
    payload: {
      title?: string;
      drive_url?: string;
      status?: 'RAW' | 'EDITING' | 'APPROVED' | 'PUBLISHED';
      published_url?: string | null;
      notes?: string | null;
    }
  ): Promise<JobMediaDeliverable> => {
    const { data, error } = await supabase
      .from('job_media_deliverables')
      .update(payload)
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    return mapJobDeliverable(data);
  },

  deleteDeliverableById: async (id: string): Promise<void> => {
    const { data, error } = await supabase
      .from('job_media_deliverables')
      .delete()
      .eq('id', id)
      .select('id');
    if (error) throw error;
    if (!data || data.length === 0) {
      throw new AppError(
        'Bạn không có quyền xóa sản phẩm bàn giao này!',
        'DELETE_FORBIDDEN',
        403
      );
    }
  },
};
