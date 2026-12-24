import {
  supabase,
  NESTED_USER_SELECT,
  fetchAllSupabasePages,
} from '../../core/supabaseClient';
import { mapDevice, mapDeviceAssignment, mapMaintenanceLog } from '../mappers';
import { userRepository } from './userRepository';
import type { Device, DeviceAssignment, DeviceMaintenanceLog } from '../entities';

export const deviceRepository = {
  findAllDevices: async (): Promise<Device[]> => {
    const rows = await fetchAllSupabasePages((from, to) =>
      supabase
        .from('devices')
        .select(`
          *,
          assignments:device_assignments(
            *,
            operator:users(${NESTED_USER_SELECT}),
            job:jobs(id, title, date, shift_time, location, level, department, status, is_active)
          )
        `)
        .eq('is_active', true)
        .order('code', { ascending: true })
        .range(from, to)
    );

    const needsDir = rows.some((d: any) =>
      d.assignments?.some((a: any) => !a.operator && a.operator_id)
    );
    const dirMap = needsDir ? await userRepository.getDirectoryMap() : new Map();

    return rows.map((d: any) => {
      const mapped = mapDevice(d);
      if (dirMap.size > 0 && mapped.assignments) {
        mapped.assignments = mapped.assignments.map((a) => ({
          ...a,
          operator: a.operator || dirMap.get(a.operatorId),
        }));
      }
      return mapped;
    });
  },

  insertDevice: async (payload: Record<string, any>): Promise<Device> => {
    const { data, error } = await supabase
      .from('devices')
      .insert({ ...payload, is_active: true })
      .select()
      .single();

    if (error) throw error;
    return mapDevice(data);
  },

  updateDeviceById: async (id: string, payload: Record<string, any>): Promise<Device> => {
    const { data, error } = await supabase
      .from('devices')
      .update(payload)
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    return mapDevice(data);
  },

  deleteDeviceById: async (id: string): Promise<void> => {
    const { error } = await supabase.from('devices').delete().eq('id', id);
    if (error) throw error;
  },

  findAllAssignments: async (): Promise<DeviceAssignment[]> => {
    const rows = await fetchAllSupabasePages((from, to) =>
      supabase
        .from('device_assignments')
        .select(`
          *,
          device:devices(*),
          operator:users(${NESTED_USER_SELECT}),
          job:jobs(id, title, date, shift_time, location, level, department, status, is_active)
        `)
        .eq('is_active', true)
        .order('borrow_date', { ascending: false })
        .range(from, to)
    );

    const needsDir = rows.some((da: any) => !da.operator && da.operator_id);
    const dirMap = needsDir ? await userRepository.getDirectoryMap() : new Map();

    return rows.map((da: any) => {
      const mapped = mapDeviceAssignment(da);
      if (!mapped.operator && mapped.operatorId && dirMap.has(mapped.operatorId)) {
        mapped.operator = dirMap.get(mapped.operatorId);
      }
      return mapped;
    });
  },

  findActiveBorrowedByDeviceId: async (deviceId: string, targetDate?: string) => {
    const { data, error } = await supabase
      .from('device_assignments')
      .select('id, borrow_date, operator_id, operator:users(name), job:jobs(title, date)')
      .eq('device_id', deviceId)
      .eq('status', 'BORROWED')
      .eq('is_active', true);

    if (error) throw error;
    const rows = Array.isArray(data) ? data : data ? [data] : [];
    if (rows.length === 0) return null;

    if (targetDate) {
      const cleanTarget = String(targetDate).slice(0, 10);
      const matched = rows.find((r: any) => {
        const jDate = r.job?.date ? String(r.job.date).slice(0, 10) : String(r.borrow_date || '').slice(0, 10);
        return jDate === cleanTarget;
      });
      return matched || null;
    }

    return rows[0] || null;
  },

  findActiveBorrowedByOperatorId: async (operatorId: string, targetDate?: string) => {
    const { data, error } = await supabase
      .from('device_assignments')
      .select('id, borrow_date, device_id, ownership_type, device:devices(name), job:jobs(title, date)')
      .eq('operator_id', operatorId)
      .eq('status', 'BORROWED')
      .eq('is_active', true);

    if (error) throw error;
    const rows = Array.isArray(data) ? data : data ? [data] : [];
    if (rows.length === 0) return null;

    if (targetDate) {
      const cleanTarget = String(targetDate).slice(0, 10);
      const matched = rows.find((r: any) => {
        const jDate = r.job?.date ? String(r.job.date).slice(0, 10) : String(r.borrow_date || '').slice(0, 10);
        return jDate === cleanTarget;
      });
      return matched || null;
    }

    return rows[0] || null;
  },

  insertAssignment: async (payload: {
    device_id: string;
    operator_id: string;
    job_id: string;
    borrow_date?: string;
    shift_time?: string | null;
    handover_note?: string | null;
    status: 'BORROWED';
    ownership_type?: 'UTH_MEDIA' | 'PERSONAL';
  }): Promise<DeviceAssignment> => {
    const { data: inJob } = await supabase
      .from('job_assignments')
      .select('id')
      .eq('job_id', payload.job_id)
      .eq('user_id', payload.operator_id)
      .eq('is_active', true)
      .neq('status', 'REJECTED')
      .limit(1);

    const hasInJob = Array.isArray(inJob) ? inJob.length > 0 : Boolean(inJob);
    if (!hasInJob) {
      throw new Error(
        'Chỉ nhân sự đã được phân công trong Ekip của Job này mới được nhận bàn giao thiết bị!'
      );
    }

    const { data, error } = await supabase
      .from('device_assignments')
      .insert({ ...payload, is_active: true })
      .select(`
        *,
        device:devices(*),
        operator:users(${NESTED_USER_SELECT}),
        job:jobs(*)
      `)
      .single();

    if (error) {
      if (error.message?.includes('Thiết bị này đã có người mượn') || (error as any).code === 'P0001') {
        throw new Error(error.message);
      }
      throw error;
    }

    return mapDeviceAssignment(data);
  },

  findAssignmentById: async (assignmentId: string): Promise<DeviceAssignment | null> => {
    const { data, error } = await supabase
      .from('device_assignments')
      .select(`
        *,
        device:devices(*),
        operator:users(${NESTED_USER_SELECT}),
        job:jobs(*)
      `)
      .eq('id', assignmentId)
      .maybeSingle();

    if (error) throw error;
    if (!data) return null;
    return mapDeviceAssignment(data);
  },

  /** Lấy các phân công công việc (job_assignments) của 1 nhân sự trong 1 Job để kiểm tra khóa "Đã hoàn thành Job". */
  findJobAssignmentsForOperator: async (
    jobId: string,
    userId: string
  ): Promise<Array<{ userId: string; status: string; completedAt?: string | null; isActive: boolean }>> => {
    const { data, error } = await supabase
      .from('job_assignments')
      .select('id, user_id, status, completed_at, is_active')
      .eq('job_id', jobId)
      .eq('user_id', userId);

    if (error) throw error;
    return (data || []).map((r: any) => ({
      userId: r.user_id,
      status: r.status,
      completedAt: r.completed_at ?? null,
      isActive: r.is_active !== false,
    }));
  },

  closeExpiredAssignmentRpc: async (assignmentId: string): Promise<boolean> => {
    const { data, error } = await supabase.rpc('close_expired_device_assignment', {
      p_assignment_id: assignmentId,
    });
    if (error) {
      const code = String((error as any)?.code || '');
      const msg = String(error.message || '');
      if (code === 'PGRST202' || msg.includes('Could not find the function')) {
        return false;
      }
      throw error;
    }
    return Boolean(data);
  },

  deleteAssignmentById: async (assignmentId: string): Promise<void> => {
    const { data, error } = await supabase
      .from('device_assignments')
      .delete()
      .eq('id', assignmentId)
      .select('id');
    if (error) throw error;
    if (!data || data.length === 0) {
      throw new Error('Không thể gỡ thiết bị (bạn không có quyền hoặc thiết bị đã check-in)!');
    }
  },

  updateAssignmentById: async (
    assignmentId: string,
    payload: {
      status?: 'BORROWED' | 'RETURNED' | 'ISSUE';
      return_date?: string | null;
      return_note?: string | null;
      check_in_at?: string | null;
      check_in_location?: string | null;
      check_in_proof_url?: string | null;
      check_out_at?: string | null;
      check_out_location?: string | null;
      check_out_proof_url?: string | null;
    }
  ): Promise<DeviceAssignment> => {
    const { data, error } = await supabase
      .from('device_assignments')
      .update(payload)
      .eq('id', assignmentId)
      .select(`
        *,
        device:devices(*),
        operator:users(${NESTED_USER_SELECT}),
        job:jobs(*)
      `)
      .single();

    if (error) throw error;
    return mapDeviceAssignment(data);
  },

  findMaintenanceLogs: async (deviceId?: string): Promise<DeviceMaintenanceLog[]> => {
    let query = supabase
      .from('device_maintenance_logs')
      .select(`
        *,
        device:devices(*)
      `)
      .eq('is_active', true)
      .order('created_at', { ascending: false });

    if (deviceId) {
      query = query.eq('device_id', deviceId);
    }

    const { data, error } = await query;
    if (error) throw error;
    const rows = data || [];
    const needsDir = rows.some((m: any) => m.reported_by || m.responsible_user_id);
    const dirMap = needsDir ? await userRepository.getDirectoryMap() : new Map();

    return rows.map((m: any) => {
      const mapped = mapMaintenanceLog(m);
      if (dirMap.size > 0) {
        if (mapped.reportedBy && !mapped.reporter) {
          mapped.reporter = dirMap.get(mapped.reportedBy);
        }
        if (mapped.responsibleUserId && !mapped.responsibleUser) {
          mapped.responsibleUser = dirMap.get(mapped.responsibleUserId);
        }
      }
      return mapped;
    });
  },

  insertMaintenanceLog: async (payload: {
    device_id: string;
    reported_by?: string | null;
    responsible_user_id?: string | null;
    issue_description: string;
    repair_cost?: number;
    repair_vendor?: string | null;
    status?: 'IN_PROGRESS' | 'FIXED' | 'CANT_FIX';
    sent_date?: string | null;
    notes?: string | null;
  }): Promise<DeviceMaintenanceLog> => {
    const { data, error } = await supabase
      .from('device_maintenance_logs')
      .insert({ ...payload, is_active: true })
      .select()
      .single();

    if (error) throw error;
    return mapMaintenanceLog(data);
  },

  updateMaintenanceLogById: async (
    id: string,
    payload: {
      issue_description?: string;
      repair_cost?: number;
      repair_vendor?: string | null;
      status?: 'IN_PROGRESS' | 'FIXED' | 'CANT_FIX';
      returned_date?: string | null;
      notes?: string | null;
    }
  ): Promise<DeviceMaintenanceLog> => {
    const { data, error } = await supabase
      .from('device_maintenance_logs')
      .update(payload)
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    return mapMaintenanceLog(data);
  },

  deleteMaintenanceLogById: async (id: string): Promise<void> => {
    const { error } = await supabase.from('device_maintenance_logs').delete().eq('id', id);
    if (error) throw error;
  },
};
