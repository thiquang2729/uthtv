import { supabase } from '../../core/supabaseClient';
import { mapJob, mapJobAssignment, mapJobDeliverable, mapCampaign } from '../mappers';
import { userRepository } from './userRepository';
import type { Job, JobAssignment, JobMediaDeliverable, Campaign, DeviceAssignment } from '../entities';
import { AppError } from '../../core/errors';

const JOB_META_STORAGE_KEY = 'uth_job_meta_fallback_v1';
const ASSIGNMENT_CHECKIN_STORAGE_KEY = 'uth_assignment_checkin_fallback_v1';
export const DEVICE_CHECKIN_STORAGE_KEY = 'uth_device_checkin_fallback_v1';
export const LOCAL_DEVICE_ASSIGNMENTS_KEY = 'uth_local_device_assignments_v1';

export const getLocalFallbackDeviceAssignments = (): DeviceAssignment[] => {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const raw = window.localStorage.getItem(LOCAL_DEVICE_ASSIGNMENTS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
};

export const saveLocalFallbackDeviceAssignment = (da: DeviceAssignment) => {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    const list = getLocalFallbackDeviceAssignments().filter((item) => item.id !== da.id);
    list.unshift(da);
    window.localStorage.setItem(LOCAL_DEVICE_ASSIGNMENTS_KEY, JSON.stringify(list));
  } catch {
    // ignore storage errors
  }
};

export const updateLocalFallbackDeviceAssignment = (
  assignmentId: string,
  patch: Partial<DeviceAssignment>
): DeviceAssignment | null => {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const list = getLocalFallbackDeviceAssignments();
    const idx = list.findIndex((item) => item.id === assignmentId);
    if (idx === -1) return null;
    const updated: DeviceAssignment = {
      ...list[idx],
      ...patch,
    };
    list[idx] = updated;
    window.localStorage.setItem(LOCAL_DEVICE_ASSIGNMENTS_KEY, JSON.stringify(list));
    return updated;
  } catch {
    return null;
  }
};

interface CheckInOutLocalMeta {
  checkInAt?: string;
  checkInLocation?: string;
  checkInProofUrl?: string;
  checkOutAt?: string;
  checkOutLocation?: string;
  checkOutProofUrl?: string;
  completedAt?: string;
  status?: 'PENDING' | 'APPROVED' | 'REJECTED';
  isSuperAdminOverride?: boolean;
  dailyPay?: number;
}

const getLocalAssignmentCheckInMap = (): Record<string, CheckInOutLocalMeta> => {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return {};
    const raw = window.localStorage.getItem(ASSIGNMENT_CHECKIN_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
};

export const saveLocalAssignmentCheckIn = (assignmentId: string, meta: Partial<CheckInOutLocalMeta>) => {
  try {
    if (typeof window === 'undefined' || !window.localStorage || !assignmentId) return;
    const map = getLocalAssignmentCheckInMap();
    const prev = map[assignmentId] || {};
    map[assignmentId] = {
      checkInAt: meta.checkInAt !== undefined ? meta.checkInAt : prev.checkInAt,
      checkInLocation: meta.checkInLocation !== undefined ? meta.checkInLocation : prev.checkInLocation,
      checkInProofUrl: meta.checkInProofUrl !== undefined ? meta.checkInProofUrl : prev.checkInProofUrl,
      checkOutAt: meta.checkOutAt !== undefined ? meta.checkOutAt : prev.checkOutAt,
      checkOutLocation: meta.checkOutLocation !== undefined ? meta.checkOutLocation : prev.checkOutLocation,
      checkOutProofUrl: meta.checkOutProofUrl !== undefined ? meta.checkOutProofUrl : prev.checkOutProofUrl,
      completedAt: meta.completedAt !== undefined ? meta.completedAt : prev.completedAt,
      status: meta.status !== undefined ? meta.status : prev.status,
      isSuperAdminOverride:
        meta.isSuperAdminOverride !== undefined ? meta.isSuperAdminOverride : prev.isSuperAdminOverride,
      dailyPay: meta.dailyPay !== undefined ? meta.dailyPay : prev.dailyPay,
    };
    window.localStorage.setItem(ASSIGNMENT_CHECKIN_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
};

export const applyLocalAssignmentCheckIn = (a: JobAssignment): JobAssignment => {
  const local = getLocalAssignmentCheckInMap()[a.id];
  if (!local) return a;
  return {
    ...a,
    dailyPay: a.dailyPay > 0 ? a.dailyPay : (local.dailyPay || a.dailyPay),
    checkInAt: a.checkInAt || local.checkInAt,
    checkInLocation: a.checkInLocation || local.checkInLocation,
    checkInProofUrl: a.checkInProofUrl || local.checkInProofUrl,
    checkOutAt: a.checkOutAt || local.checkOutAt,
    checkOutLocation: a.checkOutLocation || local.checkOutLocation,
    checkOutProofUrl: a.checkOutProofUrl || local.checkOutProofUrl,
    completedAt: a.completedAt || local.completedAt,
    status: a.status === 'APPROVED' ? 'APPROVED' : (local.status || a.status),
    isSuperAdminOverride: Boolean(a.isSuperAdminOverride || local.isSuperAdminOverride),
  };
};

export const getLocalDeviceCheckInMap = (): Record<string, CheckInOutLocalMeta> => {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return {};
    const raw = window.localStorage.getItem(DEVICE_CHECKIN_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
};

export const saveLocalDeviceCheckIn = (deviceAssignmentId: string, meta: Partial<CheckInOutLocalMeta>) => {
  try {
    if (typeof window === 'undefined' || !window.localStorage || !deviceAssignmentId) return;
    const map = getLocalDeviceCheckInMap();
    const prev = map[deviceAssignmentId] || {};
    map[deviceAssignmentId] = {
      checkInAt: meta.checkInAt !== undefined ? meta.checkInAt : prev.checkInAt,
      checkInLocation: meta.checkInLocation !== undefined ? meta.checkInLocation : prev.checkInLocation,
      checkInProofUrl: meta.checkInProofUrl !== undefined ? meta.checkInProofUrl : prev.checkInProofUrl,
      checkOutAt: meta.checkOutAt !== undefined ? meta.checkOutAt : prev.checkOutAt,
      checkOutLocation: meta.checkOutLocation !== undefined ? meta.checkOutLocation : prev.checkOutLocation,
      checkOutProofUrl: meta.checkOutProofUrl !== undefined ? meta.checkOutProofUrl : prev.checkOutProofUrl,
    };
    window.localStorage.setItem(DEVICE_CHECKIN_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
};

export const applyLocalDeviceCheckIn = (da: DeviceAssignment): DeviceAssignment => {
  const local = getLocalDeviceCheckInMap()[da.id];
  if (!local) return da;
  return {
    ...da,
    checkInAt: da.checkInAt || local.checkInAt,
    checkInLocation: da.checkInLocation || local.checkInLocation,
    checkInProofUrl: da.checkInProofUrl || local.checkInProofUrl,
    checkOutAt: da.checkOutAt || local.checkOutAt,
    checkOutLocation: da.checkOutLocation || local.checkOutLocation,
    checkOutProofUrl: da.checkOutProofUrl || local.checkOutProofUrl,
  };
};

const getLocalJobMetaMap = (): Record<string, { level?: string; maxParticipants?: number | null }> => {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return {};
    const raw = window.localStorage.getItem(JOB_META_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
};

const saveLocalJobMeta = (jobId: string, meta: { level?: string | null; maxParticipants?: number | null }) => {
  try {
    if (typeof window === 'undefined' || !window.localStorage || !jobId) return;
    const map = getLocalJobMetaMap();
    map[jobId] = {
      level: meta.level ?? map[jobId]?.level ?? 'OTHER',
      maxParticipants:
        meta.maxParticipants !== undefined ? meta.maxParticipants : (map[jobId]?.maxParticipants ?? null),
    };
    window.localStorage.setItem(JOB_META_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
};

const applyLocalJobMeta = (mapped: Job): Job => {
  const localMeta = getLocalJobMetaMap()[mapped.id];
  if (localMeta) {
    if ((!mapped.level || mapped.level === 'OTHER') && localMeta.level) {
      mapped.level = localMeta.level;
    }
    if (mapped.maxParticipants == null && localMeta.maxParticipants != null) {
      mapped.maxParticipants = localMeta.maxParticipants;
    }
  }
  mapped.assignments = (mapped.assignments || []).map(applyLocalAssignmentCheckIn);
  const existingDaIds = new Set((mapped.deviceAssignments || []).map((da) => da.id));
  const localDasForJob = getLocalFallbackDeviceAssignments().filter(
    (da) => da.jobId === mapped.id && da.isActive !== false && !existingDaIds.has(da.id)
  );
  mapped.deviceAssignments = [...(mapped.deviceAssignments || []), ...localDasForJob].map(
    applyLocalDeviceCheckIn
  );
  return mapped;
};

export const jobRepository = {
  findJobs: async (params?: {
    month?: number;
    year?: number;
    date?: string;
    campaignId?: string;
    userId?: string;
  }): Promise<Job[]> => {
    let query = supabase
      .from('jobs')
      .select(`
        *,
        campaign:campaigns(*),
        assignments:job_assignments(
          *,
          user:users(*)
        ),
        device_assignments(
          *,
          device:devices(*),
          operator:users(*)
        ),
        deliverables:job_media_deliverables(
          *,
          editor:users(*)
        )
      `)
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

    query = query.order('date', { ascending: false });

    const { data, error } = await query;
    if (error) throw error;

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
    const dirMap = needsDirectory ? await userRepository.getDirectoryMap() : new Map();

    return jobs.map((job: any) => {
      const mapped = mapJob(job);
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
      return applyLocalJobMeta(mapped);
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
    title: string;
    location?: string | null;
    shift_time?: string | null;
    campaign_id?: string | null;
    drive_folder_url?: string | null;
    level?: string | null;
    max_participants?: number | null;
  }): Promise<Job> => {
    let { data, error } = await supabase
      .from('jobs')
      .insert({ ...payload, is_active: true })
      .select()
      .single();

    if (
      error &&
      ((error as any).code === 'PGRST204' ||
        error.message?.includes('level') ||
        error.message?.includes('max_participants') ||
        error.message?.includes('drive_folder_url'))
    ) {
      const { level: _lvl, max_participants: _maxP, drive_folder_url: _drv, ...safePayload } = payload;
      const retry = await supabase
        .from('jobs')
        .insert({ ...safePayload, is_active: true })
        .select()
        .single();
      data = retry.data;
      error = retry.error;
    }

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

    if (data?.id) {
      saveLocalJobMeta(data.id, {
        level: payload.level,
        maxParticipants: payload.max_participants,
      });
    }
    return applyLocalJobMeta(mapJob(data));
  },

  updateJobById: async (
    id: string,
    payload: {
      title?: string;
      location?: string | null;
      shift_time?: string | null;
      campaign_id?: string | null;
      drive_folder_url?: string | null;
      level?: string | null;
      max_participants?: number | null;
      is_active?: boolean;
    }
  ): Promise<Job> => {
    let { data, error } = await supabase
      .from('jobs')
      .update(payload)
      .eq('id', id)
      .select()
      .single();

    if (
      error &&
      ((error as any).code === 'PGRST204' ||
        error.message?.includes('level') ||
        error.message?.includes('max_participants') ||
        error.message?.includes('drive_folder_url'))
    ) {
      const { level: _lvl, max_participants: _maxP, drive_folder_url: _drv, ...safePayload } = payload;
      if (Object.keys(safePayload).length > 0) {
        const retry = await supabase
          .from('jobs')
          .update(safePayload)
          .eq('id', id)
          .select()
          .single();
        data = retry.data;
        error = retry.error;
      } else {
        const fetchRes = await supabase.from('jobs').select().eq('id', id).single();
        data = fetchRes.data;
        error = fetchRes.error;
      }
      if (!error) {
        saveLocalJobMeta(id, {
          level: payload.level,
          maxParticipants: payload.max_participants,
        });
      }
    }

    if (error) throw error;
    return applyLocalJobMeta(mapJob(data));
  },

  deleteJobById: async (id: string): Promise<void> => {
    // Kiểm tra an toàn: Không cho phép xóa Job nếu đã có nhân sự hoàn thành công việc
    const { data: assignments, error: fetchErr } = await supabase
      .from('job_assignments')
      .select('id, status, is_active, completed_at')
      .eq('job_id', id)
      .eq('is_active', true);

    if (!fetchErr && assignments && assignments.length > 0) {
      const localMap = getLocalAssignmentCheckInMap();
      const hasApproved = assignments.some((a: any) => {
        const localMeta = localMap[a.id];
        const status = localMeta?.status || a.status;
        const completedAt = localMeta?.completedAt || a.completed_at;
        return status === 'APPROVED' || (Boolean(completedAt) && status !== 'REJECTED');
      });

      if (hasApproved) {
        throw new AppError(
          'Không thể xóa Job vì đã có nhân sự hoàn thành công việc!',
          'JOB_HAS_COMPLETED_ASSIGNMENTS',
          400
        );
      }
    }

    const { error } = await supabase.from('jobs').delete().eq('id', id);
    if (error) throw error;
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
      .eq('role', payload.role)
      .eq('is_active', true)
      .maybeSingle();

    if (existing) {
      throw new Error(
        'Nhân sự này đã đảm nhận vai trò này trong Job rồi! Một người có thể nhận các vai trò khác nhau.'
      );
    }

    const { data, error } = await supabase
      .from('job_assignments')
      .insert({ ...payload, is_active: true })
      .select()
      .single();

    if (error) throw error;
    return mapJobAssignment(data);
  },

  updateAssignmentById: async (id: string, payload: Record<string, any>): Promise<JobAssignment> => {
    let { data, error } = await supabase
      .from('job_assignments')
      .update(payload)
      .eq('id', id)
      .select()
      .single();

    if (
      error &&
      ((error as any).code === 'PGRST204' ||
        error.message?.includes('check_in') ||
        error.message?.includes('check_out') ||
        error.message?.includes('completed_at') ||
        error.message?.includes('is_super_admin_override'))
    ) {
      const {
        check_in_at: _ciAt,
        check_in_location: _ciLoc,
        check_in_proof_url: _ciUrl,
        check_out_at: _coAt,
        check_out_location: _coLoc,
        check_out_proof_url: _coUrl,
        completed_at: _compAt,
        is_super_admin_override: _ovr,
        ...safePayload
      } = payload;

      if (Object.keys(safePayload).length > 0) {
        const retry = await supabase
          .from('job_assignments')
          .update(safePayload)
          .eq('id', id)
          .select()
          .single();
        data = retry.data;
        error = retry.error;
      } else {
        const fetchRes = await supabase.from('job_assignments').select().eq('id', id).single();
        data = fetchRes.data;
        error = fetchRes.error;
      }

      if (!error) {
        saveLocalAssignmentCheckIn(id, {
          checkInAt: payload.check_in_at,
          checkInLocation: payload.check_in_location,
          checkInProofUrl: payload.check_in_proof_url,
          checkOutAt: payload.check_out_at,
          checkOutLocation: payload.check_out_location,
          checkOutProofUrl: payload.check_out_proof_url,
          completedAt: payload.completed_at,
          status: payload.status,
          isSuperAdminOverride: payload.is_super_admin_override,
          dailyPay: payload.daily_pay !== undefined ? Number(payload.daily_pay) : undefined,
        });
      }
    }

    if (error) throw error;
    return applyLocalAssignmentCheckIn(mapJobAssignment(data));
  },

  deleteAssignmentById: async (id: string): Promise<void> => {
    const { error } = await supabase.from('job_assignments').delete().eq('id', id);
    if (error) throw error;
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
    const { error } = await supabase.from('job_media_deliverables').delete().eq('id', id);
    if (error) throw error;
  },
};
