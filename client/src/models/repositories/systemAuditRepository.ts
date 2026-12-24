import {
  supabase,
  isSupabaseConfigured,
  fetchAllSupabasePages,
} from '../../core/supabaseClient';
import {
  buildSecurityHealthChecks,
  detectBusinessAnomalies,
  evaluateSessionAuditRows,
  parseRawAuditEvent,
  type DbAuditHealthRpcResult,
  type SystemAuditSnapshot,
} from '../../controllers/systemAuditController';

export const systemAuditRepository = {
  /**
   * Tải toàn bộ ảnh chụp kiểm toán hệ thống (Read-only, chỉ dành cho SUPER_ADMIN).
   */
  loadSnapshot: async (limit: number = 400): Promise<SystemAuditSnapshot> => {
    const loadedAt = new Date().toISOString();

    if (!isSupabaseConfigured) {
      return {
        loadedAt,
        supabaseConnected: false,
        healthRpcAvailable: false,
        dbHealth: null,
        healthChecks: buildSecurityHealthChecks({
          supabaseConnected: false,
          healthRpcAvailable: false,
          dbHealth: null,
          probe005PaysAvailable: false,
        }),
        events: [],
        sessions: [],
        anomalies: [],
      };
    }

    const [
      auditLogsRes,
      usersData,
      jobsData,
      jobAssignmentsData,
      deviceAssignmentsData,
      devicesData,
      healthRpcRes,
    ] = await Promise.all([
      supabase
        .from('audit_logs')
        .select('id, created_at, action, resource, resource_id, user_id, user_name, details')
        .eq('is_active', true)
        .neq('action', 'INIT_SYSTEM')
        .order('created_at', { ascending: false })
        .limit(limit),
      fetchAllSupabasePages((from, to) =>
        supabase
          .from('users')
          .select(
            'id, name, email, role, department, is_active, phone, bank_name, bank_number, must_complete_onboarding, session_token, device_info, ip_address, last_activity, session_expires_at'
          )
          .order('name', { ascending: true })
          .range(from, to)
      ),
      fetchAllSupabasePages((from, to) =>
        supabase
          .from('jobs')
          .select('id, title, date, end_date, department, status, is_active')
          .eq('is_active', true)
          .order('date', { ascending: false })
          .range(from, to)
      ),
      fetchAllSupabasePages((from, to) =>
        supabase
          .from('job_assignments')
          .select(
            'id, job_id, user_id, status, check_in_proof_url, check_out_proof_url, is_super_admin_override, is_active'
          )
          .eq('is_active', true)
          .range(from, to)
      ),
      fetchAllSupabasePages((from, to) =>
        supabase
          .from('device_assignments')
          .select('id, device_id, operator_id, job_id, status, borrow_date, is_active')
          .eq('is_active', true)
          .range(from, to)
      ),
      fetchAllSupabasePages((from, to) =>
        supabase.from('devices').select('id, name, code').range(from, to)
      ),
      supabase.rpc('get_system_audit_health').then(
        (res) => res,
        (err) => ({ data: null, error: err })
      ),
    ]);

    if (auditLogsRes.error) {
      throw auditLogsRes.error;
    }

    const healthRpcAvailable = !healthRpcRes.error && Boolean(healthRpcRes.data);
    const dbHealth = healthRpcAvailable
      ? (healthRpcRes.data as DbAuditHealthRpcResult)
      : null;

    let probe005PaysAvailable = Boolean(dbHealth?.migrations?.migration_005_rpc_pays);
    if (!healthRpcAvailable) {
      const probe = await supabase
        .rpc('get_visible_assignment_pays', { p_assignment_ids: [] })
        .then(
          (r) => !r.error,
          () => false
        );
      probe005PaysAvailable = probe;
    }

    const usersById = new Map<
      string,
      { name: string; role: string; department?: string | null }
    >();
    for (const u of usersData as any[]) {
      if (u?.id) {
        usersById.set(u.id, {
          name: u.name,
          role: u.role,
          department: u.department,
        });
      }
    }

    const devicesById = new Map<string, { name: string; code?: string | null }>();
    for (const d of devicesData as any[]) {
      if (d?.id) {
        devicesById.set(d.id, { name: d.name, code: d.code });
      }
    }

    const events = (auditLogsRes.data || []).map((row: any) =>
      parseRawAuditEvent(row, row.user_id ? usersById.get(row.user_id) : undefined)
    );

    const sessions = evaluateSessionAuditRows(usersData as any[], loadedAt);

    const anomalies = detectBusinessAnomalies({
      jobs: jobsData as any[],
      jobAssignments: jobAssignmentsData as any[],
      deviceAssignments: deviceAssignmentsData as any[],
      usersById,
      devicesById,
    });

    const healthChecks = buildSecurityHealthChecks({
      supabaseConnected: true,
      healthRpcAvailable,
      dbHealth,
      probe005PaysAvailable,
    });

    return {
      loadedAt,
      supabaseConnected: true,
      healthRpcAvailable,
      dbHealth,
      healthChecks,
      events,
      sessions,
      anomalies,
    };
  },

  /**
   * Lắng nghe biến động INSERT mới trên bảng public.audit_logs qua Supabase Realtime.
   * Trả về hàm hủy đăng ký channel.
   */
  subscribeAuditLogsRealtime: (
    onNewEvent: () => void,
    onStatusChange?: (status: 'SUBSCRIBED' | 'DISCONNECTED' | 'ERROR') => void
  ): (() => void) => {
    if (!isSupabaseConfigured) {
      onStatusChange?.('DISCONNECTED');
      return () => {};
    }

    const channelName = `uth_system_audit_realtime_${Date.now()}`;
    const channel = supabase
      .channel(channelName)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'audit_logs' },
        () => {
          onNewEvent();
        }
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          onStatusChange?.('SUBSCRIBED');
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          onStatusChange?.('ERROR');
        } else if (status === 'CLOSED') {
          onStatusChange?.('DISCONNECTED');
        }
      });

    return () => {
      void supabase.removeChannel(channel);
    };
  },
};
