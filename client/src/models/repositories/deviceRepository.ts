import { supabase } from '../../core/supabaseClient';
import { mapDevice, mapDeviceAssignment, mapMaintenanceLog } from '../mappers';
import { userRepository } from './userRepository';
import {
  saveLocalDeviceCheckIn,
  applyLocalDeviceCheckIn,
  getLocalFallbackDeviceAssignments,
  saveLocalFallbackDeviceAssignment,
  updateLocalFallbackDeviceAssignment,
} from './jobRepository';
import type { Device, DeviceAssignment, DeviceMaintenanceLog } from '../entities';

const getLocalTodayStr = (): string => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export const deviceRepository = {
  findAllDevices: async (): Promise<Device[]> => {
    const { data, error } = await supabase
      .from('devices')
      .select(`
        *,
        assignments:device_assignments(
          *,
          operator:users(*),
          job:jobs(*)
        )
      `)
      .eq('is_active', true)
      .order('code', { ascending: true });

    if (error) throw error;

    const rows = data || [];
    const todayStr = getLocalTodayStr();
    const expiredAssignmentIds: string[] = [];
    const freedDeviceIds: string[] = [];

    const needsDir = rows.some((d: any) =>
      d.assignments?.some((a: any) => !a.operator && a.operator_id)
    );
    const dirMap = needsDir ? await userRepository.getDirectoryMap() : new Map();

    const localAssignments = getLocalFallbackDeviceAssignments();

    const mappedDevices = rows.map((d: any) => {
      const allBorrowed = Array.isArray(d.assignments)
        ? d.assignments.filter((a: any) => a.status === 'BORROWED' && a.is_active !== false)
        : [];

      const activeBorrowed = allBorrowed.filter((a: any) => {
        const jobDate = a.job?.date ? String(a.job.date).slice(0, 10) : null;
        if (jobDate && jobDate < todayStr) {
          expiredAssignmentIds.push(a.id);
          return false;
        }
        return true;
      });

      const localBorrowedForDevice = localAssignments.filter((la) => {
        if (la.deviceId !== d.id || la.status !== 'BORROWED' || la.isActive === false) return false;
        const jobDate = la.job?.date ? String(la.job.date).slice(0, 10) : la.borrowDate?.slice(0, 10);
        if (jobDate && jobDate < todayStr) {
          updateLocalFallbackDeviceAssignment(la.id, {
            status: 'RETURNED',
            returnDate: new Date().toISOString(),
            returnNote: 'Hệ thống tự động đóng phiếu mượn do Job đã qua ngày',
          });
          return false;
        }
        return true;
      });

      const hasLocalBorrowed = localBorrowedForDevice.length > 0;

      const effectiveStatus =
        hasLocalBorrowed
          ? 'IN_USE'
          : d.status === 'IN_USE' && activeBorrowed.length === 0 && allBorrowed.length > 0
          ? 'AVAILABLE'
          : d.status;

      if (effectiveStatus === 'AVAILABLE' && d.status === 'IN_USE') {
        freedDeviceIds.push(d.id);
      }

      const mapped = mapDevice({ ...d, status: effectiveStatus, assignments: activeBorrowed });
      if (hasLocalBorrowed) {
        const existingIds = new Set((mapped.assignments || []).map((a) => a.id));
        const extra = localBorrowedForDevice.filter((la) => !existingIds.has(la.id));
        mapped.assignments = [...(mapped.assignments || []), ...extra];
      }
      if (dirMap.size > 0 && mapped.assignments) {
        mapped.assignments = mapped.assignments.map((a) => ({
          ...a,
          operator: a.operator || dirMap.get(a.operatorId),
        }));
      }
      return mapped;
    });

    if (expiredAssignmentIds.length > 0) {
      supabase
        .from('device_assignments')
        .update({
          status: 'RETURNED',
          return_date: new Date().toISOString(),
          return_note: 'Hệ thống tự động đóng phiếu mượn do Job đã qua ngày',
        })
        .in('id', expiredAssignmentIds)
        .then(() => {});
    }
    if (freedDeviceIds.length > 0) {
      supabase
        .from('devices')
        .update({ status: 'AVAILABLE' })
        .in('id', freedDeviceIds)
        .then(() => {});
    }

    return mappedDevices;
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
    const { data, error } = await supabase
      .from('device_assignments')
      .select(`
        *,
        device:devices(*),
        operator:users(*),
        job:jobs(*)
      `)
      .eq('is_active', true)
      .order('borrow_date', { ascending: false });

    if (error) throw error;
    const rows = data || [];
    const needsDir = rows.some((da: any) => !da.operator && da.operator_id);
    const dirMap = needsDir ? await userRepository.getDirectoryMap() : new Map();

    const remoteList = rows.map((da: any) => {
      const mapped = applyLocalDeviceCheckIn(mapDeviceAssignment(da));
      if (!mapped.operator && mapped.operatorId && dirMap.has(mapped.operatorId)) {
        mapped.operator = dirMap.get(mapped.operatorId);
      }
      return mapped;
    });

    const remoteIds = new Set(remoteList.map((da) => da.id));
    const localExtra = getLocalFallbackDeviceAssignments()
      .filter((la) => la.isActive !== false && !remoteIds.has(la.id))
      .map(applyLocalDeviceCheckIn);

    return [...localExtra, ...remoteList];
  },

  findActiveBorrowedByDeviceId: async (deviceId: string, targetDate?: string) => {
    const { data, error } = await supabase
      .from('device_assignments')
      .select('id, borrow_date, operator_id, operator:users(name), job:jobs(title, date)')
      .eq('device_id', deviceId)
      .eq('status', 'BORROWED')
      .eq('is_active', true);

    if (error) throw error;
    const remoteRows = Array.isArray(data) ? data : data ? [data] : [];
    const localRows = getLocalFallbackDeviceAssignments()
      .filter((la) => la.deviceId === deviceId && la.status === 'BORROWED' && la.isActive !== false)
      .map((la) => ({
        id: la.id,
        borrow_date: la.borrowDate,
        operator_id: la.operatorId,
        operator: la.operator ? { name: la.operator.name } : null,
        job: la.job ? { title: la.job.title, date: la.job.date } : null,
      }));

    const allRows = [...remoteRows, ...localRows];
    if (allRows.length === 0) return null;

    const cleanTargetDate = targetDate ? String(targetDate).slice(0, 10) : '';
    const todayStr = getLocalTodayStr();

    if (cleanTargetDate) {
      const sameDayRow = allRows.find((r: any) => {
        const jDate = r.job?.date
          ? String(r.job.date).slice(0, 10)
          : r.borrow_date
          ? String(r.borrow_date).slice(0, 10)
          : '';
        return jDate === cleanTargetDate;
      });
      if (sameDayRow) return sameDayRow;

      const expiredRow = allRows.find((r: any) => {
        const jDate = r.job?.date
          ? String(r.job.date).slice(0, 10)
          : r.borrow_date
          ? String(r.borrow_date).slice(0, 10)
          : '';
        return Boolean(jDate && jDate < todayStr);
      });
      if (expiredRow) return expiredRow;

      return null;
    }

    return allRows[0] || null;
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

    const insertPayload: Record<string, any> = { ...payload, is_active: true };
    let { data, error } = await supabase
      .from('device_assignments')
      .insert(insertPayload)
      .select()
      .single();

    if (error && (error.message?.includes('ownership_type') || (error as any).code === '42703')) {
      const fallbackPayload = { ...insertPayload };
      delete fallbackPayload.ownership_type;
      const retryRes = await supabase
        .from('device_assignments')
        .insert(fallbackPayload)
        .select()
        .single();
      data = retryRes.data;
      error = retryRes.error;
    }

    if (
      error &&
      ((error as any).code === '42501' ||
        (error as any).code === '23505' ||
        error.message?.toLowerCase().includes('row-level security') ||
        error.message?.toLowerCase().includes('permission denied') ||
        error.message?.includes('idx_unique_active_device_borrowed') ||
        error.message?.includes('không sẵn sàng'))
    ) {
      const [devRes, jobRes, dirMap] = await Promise.all([
        supabase.from('devices').select('*').eq('id', payload.device_id).maybeSingle(),
        supabase.from('jobs').select('*').eq('id', payload.job_id).maybeSingle(),
        userRepository.getDirectoryMap().catch(() => new Map()),
      ]);
      const localId = `local-da-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const fallbackDa: DeviceAssignment = {
        id: localId,
        jobId: payload.job_id,
        deviceId: payload.device_id,
        operatorId: payload.operator_id,
        borrowDate: payload.borrow_date || new Date().toISOString(),
        shiftTime: payload.shift_time || undefined,
        handoverNote: payload.handover_note || undefined,
        status: 'BORROWED',
        ownershipType: payload.ownership_type || (devRes.data?.ownership === 'PERSONAL' ? 'PERSONAL' : 'UTH_MEDIA'),
        isActive: true,
        device: devRes.data ? mapDevice(devRes.data) : null,
        operator: dirMap.get(payload.operator_id),
        job: jobRes.data
          ? {
              id: jobRes.data.id,
              date: jobRes.data.date,
              title: jobRes.data.title,
              location: jobRes.data.location ?? undefined,
              shiftTime: jobRes.data.shift_time ?? undefined,
              status: 'ACTIVE',
              assignments: [],
              deviceAssignments: [],
            }
          : undefined,
      };
      saveLocalFallbackDeviceAssignment(fallbackDa);
      return applyLocalDeviceCheckIn(fallbackDa);
    }

    if (error) throw error;
    return applyLocalDeviceCheckIn(mapDeviceAssignment(data));
  },

  updateAssignmentById: async (
    assignmentId: string,
    payload: {
      status?: 'BORROWED' | 'RETURNED' | 'ISSUE';
      return_date?: string;
      return_note?: string | null;
      check_in_at?: string | null;
      check_in_location?: string | null;
      check_in_proof_url?: string | null;
      check_out_at?: string | null;
      check_out_location?: string | null;
      check_out_proof_url?: string | null;
    }
  ): Promise<DeviceAssignment> => {
    if (assignmentId.startsWith('local-da-')) {
      saveLocalDeviceCheckIn(assignmentId, {
        checkInAt: payload.check_in_at ?? undefined,
        checkInLocation: payload.check_in_location ?? undefined,
        checkInProofUrl: payload.check_in_proof_url ?? undefined,
        checkOutAt: payload.check_out_at ?? undefined,
        checkOutLocation: payload.check_out_location ?? undefined,
        checkOutProofUrl: payload.check_out_proof_url ?? undefined,
      });
      const updatedLocal = updateLocalFallbackDeviceAssignment(assignmentId, {
        status: payload.status,
        returnDate: payload.return_date,
        returnNote: payload.return_note ?? undefined,
        checkInAt: payload.check_in_at ?? undefined,
        checkInLocation: payload.check_in_location ?? undefined,
        checkInProofUrl: payload.check_in_proof_url ?? undefined,
        checkOutAt: payload.check_out_at ?? undefined,
        checkOutLocation: payload.check_out_location ?? undefined,
        checkOutProofUrl: payload.check_out_proof_url ?? undefined,
      });
      if (updatedLocal) return applyLocalDeviceCheckIn(updatedLocal);
    }
    let { data, error } = await supabase
      .from('device_assignments')
      .update(payload)
      .eq('id', assignmentId)
      .select()
      .single();

    if (
      error &&
      ((error as any).code === 'PGRST204' ||
        error.message?.includes('check_in') ||
        error.message?.includes('check_out'))
    ) {
      const {
        check_in_at: _ciAt,
        check_in_location: _ciLoc,
        check_in_proof_url: _ciUrl,
        check_out_at: _coAt,
        check_out_location: _coLoc,
        check_out_proof_url: _coUrl,
        ...safePayload
      } = payload;

      if (Object.keys(safePayload).length > 0) {
        const retry = await supabase
          .from('device_assignments')
          .update(safePayload)
          .eq('id', assignmentId)
          .select()
          .single();
        data = retry.data;
        error = retry.error;
      } else {
        const fetchRes = await supabase.from('device_assignments').select().eq('id', assignmentId).single();
        data = fetchRes.data;
        error = fetchRes.error;
      }

      if (!error) {
        saveLocalDeviceCheckIn(assignmentId, {
          checkInAt: payload.check_in_at ?? undefined,
          checkInLocation: payload.check_in_location ?? undefined,
          checkInProofUrl: payload.check_in_proof_url ?? undefined,
          checkOutAt: payload.check_out_at ?? undefined,
          checkOutLocation: payload.check_out_location ?? undefined,
          checkOutProofUrl: payload.check_out_proof_url ?? undefined,
        });
      }
    }

    if (error) throw error;
    return applyLocalDeviceCheckIn(mapDeviceAssignment(data));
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
