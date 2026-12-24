import dayjs from 'dayjs';
import { normalizeAuditDetails } from '../models/repositories/auditRepository';

export type DbChangeOperation = 'INSERT' | 'UPDATE' | 'DELETE' | 'OTHER';

export interface AuditFieldDiff {
  field: string;
  label: string;
  oldValue: string;
  newValue: string;
}

export interface SystemAuditEvent {
  id: string;
  createdAt: string;
  operation: DbChangeOperation;
  action: string;
  resource: string;
  resourceLabel: string;
  resourceId: string | null;
  actorId: string | null;
  actorName: string;
  actorRole: string;
  actorDepartment: string | null;
  isSensitive: boolean;
  sensitiveReason: string | null;
  summary: string;
  diffs: AuditFieldDiff[];
  rawDetails: Record<string, any> | null;
}

export interface SessionAuditRow {
  userId: string;
  name: string;
  email: string;
  role: string;
  department: string;
  isActive: boolean;
  isSessionActive: boolean;
  deviceInfo: string | null;
  ipAddress: string | null;
  lastActivity: string | null;
  sessionExpiresAt: string | null;
  mustCompleteOnboarding: boolean;
  missingProfileFields: string[];
}

export type AnomalyCategory =
  | 'OVERDUE_DEVICE'
  | 'PAST_INCOMPLETE_JOB'
  | 'MISSING_PROOF_OR_OVERRIDE';

export interface BusinessAnomalyItem {
  id: string;
  category: AnomalyCategory;
  severity: 'HIGH' | 'MEDIUM';
  title: string;
  description: string;
  date: string | null;
  relatedUser: string | null;
  relatedDepartment: string | null;
}

export interface SecurityHealthCheckItem {
  key: string;
  label: string;
  status: 'PASS' | 'WARN' | 'FAIL';
  detail: string;
}

export interface DbAuditHealthRpcResult {
  checked_at: string;
  tables_total: number;
  tables_rls_enabled: number;
  tables_without_rls: string[];
  audited_tables: string[];
  migrations: {
    migration_005_rpc_pays: boolean;
    migration_005_safe_proof: boolean;
    migration_005_close_expired: boolean;
    migration_006_admin_feedback_policy: boolean;
    migration_007_audit_realtime: boolean;
  };
  audit_counts: {
    total: number;
    last_24h: number;
    last_7d: number;
    inserts_7d: number;
    updates_7d: number;
    deletes_7d: number;
  };
}

export interface SystemAuditSnapshot {
  loadedAt: string;
  supabaseConnected: boolean;
  healthRpcAvailable: boolean;
  dbHealth: DbAuditHealthRpcResult | null;
  healthChecks: SecurityHealthCheckItem[];
  events: SystemAuditEvent[];
  sessions: SessionAuditRow[];
  anomalies: BusinessAnomalyItem[];
}

export const SYSTEM_AUDIT_RESOURCE_LABELS: Record<string, string> = {
  users: 'Nhân sự & Tài khoản',
  jobs: 'Lịch Job / Sự kiện',
  job_assignments: 'Phân công & Chấm công',
  job_media_deliverables: 'Sản phẩm Media',
  campaigns: 'Chiến dịch',
  devices: 'Kho Thiết bị',
  device_assignments: 'Mượn / Trả thiết bị',
  device_maintenance_logs: 'Bảo trì thiết bị',
  salary_periods: 'Kỳ lương',
  direct_payouts: 'Thưởng / Chi trực tiếp',
  period_user_salaries: 'Lương cứng theo kỳ',
  payout_routings: 'Luồng gom chi trả',
  job_levels: 'Định mức Job Level',
  user_feedbacks: 'Góp ý & Báo lỗi',
  system_announcements: 'Thông báo & Cập nhật ứng dụng',
  monthly_top_quotes: 'Vinh danh Top tháng',
  banks: 'Danh mục Ngân hàng',
  specializations: 'Danh mục Chuyên môn',
  device_categories: 'Loại Thiết bị',
};

const FIELD_LABELS: Record<string, string> = {
  name: 'Tên',
  title: 'Tiêu đề',
  role: 'Vai trò',
  department: 'Ban chuyên môn',
  is_active: 'Trạng thái hoạt động',
  active: 'Hoạt động',
  base_salary: 'Lương cơ bản',
  fixed_salary: 'Lương cứng kỳ',
  daily_pay: 'Thù lao Job',
  amount: 'Số tiền',
  status: 'Trạng thái',
  level: 'Cấp độ Job',
  default_pay: 'Đơn giá chuẩn',
  date: 'Ngày bắt đầu',
  end_date: 'Ngày kết thúc',
  location: 'Địa điểm',
  shift_time: 'Ca làm việc',
  max_participants: 'Số nhân sự tối đa',
  payout_source: 'Nguồn chi trả',
  representative_id: 'Người đại diện nhận',
  beneficiary_id: 'Người thụ hưởng',
  reason: 'Lý do',
  code: 'Mã',
  category: 'Danh mục',
  ownership: 'Sở hữu',
  owner_name: 'Chủ sở hữu',
  bank_name: 'Ngân hàng',
  bank_number: 'Số tài khoản',
  bank_holder: 'Chủ tài khoản',
  phone: 'Số điện thoại',
  must_complete_onboarding: 'Bắt buộc Onboarding',
  is_super_admin_override: 'Super Admin Override',
  check_in_at: 'Giờ Check-in',
  check_out_at: 'Giờ Check-out',
  completed_at: 'Giờ Hoàn thành',
  drive_url: 'Link Drive',
  drive_folder_url: 'Thư mục Drive',
  content: 'Nội dung',
  quote: 'Câu nói vinh danh',
  return_note: 'Ghi chú trả máy',
  issue_description: 'Mô tả sự cố',
  cost: 'Chi phí',
};

const METADATA_ONLY_KEYS = new Set([
  'id',
  'created_at',
  'updated_at',
  'last_activity',
  'session_token',
  'session_expires_at',
  'device_info',
  'user_agent',
  'ip_address',
]);

const SENSITIVE_RESOURCES = new Set([
  'salary_periods',
  'direct_payouts',
  'period_user_salaries',
  'payout_routings',
  'job_levels',
]);

const SENSITIVE_USER_FIELDS = new Set([
  'role',
  'is_active',
  'active',
  'base_salary',
  'department',
  'bank_number',
  'bank_name',
  'bank_holder',
]);

const SENSITIVE_JOB_ASSIGNMENT_FIELDS = new Set([
  'daily_pay',
  'is_super_admin_override',
  'status',
]);

export function classifyDbOperation(action?: string | null): DbChangeOperation {
  const upper = String(action || '').trim().toUpperCase();
  if (upper.startsWith('CREATE_') || upper === 'INSERT') return 'INSERT';
  if (upper.startsWith('UPDATE_') || upper === 'UPDATE') return 'UPDATE';
  if (upper.startsWith('DELETE_') || upper === 'DELETE') return 'DELETE';
  return 'OTHER';
}

export function formatAuditValue(value: any): string {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'boolean') return value ? 'Có (true)' : 'Không (false)';
  if (typeof value === 'number') return value.toLocaleString('vi-VN');
  if (typeof value === 'object') {
    try {
      const serialized = JSON.stringify(value);
      return serialized.length > 140 ? `${serialized.slice(0, 140)}…` : serialized;
    } catch {
      return String(value);
    }
  }
  const str = String(value);
  return str.length > 140 ? `${str.slice(0, 140)}…` : str;
}

export function extractAuditFieldDiffs(
  operation: DbChangeOperation,
  normalizedDetails: Record<string, any> | null
): AuditFieldDiff[] {
  if (!normalizedDetails || typeof normalizedDetails !== 'object') return [];

  const diffs: AuditFieldDiff[] = [];

  if (operation === 'UPDATE') {
    for (const [key, val] of Object.entries(normalizedDetails)) {
      if (METADATA_ONLY_KEYS.has(key)) continue;
      if (val && typeof val === 'object' && !Array.isArray(val) && ('old' in val || 'new' in val)) {
        diffs.push({
          field: key,
          label: FIELD_LABELS[key] || key,
          oldValue: formatAuditValue(val.old),
          newValue: formatAuditValue(val.new),
        });
      }
    }
    return diffs;
  }

  if (operation === 'INSERT') {
    for (const [key, val] of Object.entries(normalizedDetails)) {
      if (METADATA_ONLY_KEYS.has(key)) continue;
      if (val === null || val === undefined || val === '') continue;
      diffs.push({
        field: key,
        label: FIELD_LABELS[key] || key,
        oldValue: '—',
        newValue: formatAuditValue(val),
      });
    }
    return diffs.slice(0, 16);
  }

  if (operation === 'DELETE') {
    for (const [key, val] of Object.entries(normalizedDetails)) {
      if (METADATA_ONLY_KEYS.has(key)) continue;
      if (val === null || val === undefined || val === '') continue;
      diffs.push({
        field: key,
        label: FIELD_LABELS[key] || key,
        oldValue: formatAuditValue(val),
        newValue: '(Đã xóa)',
      });
    }
    return diffs.slice(0, 16);
  }

  return diffs;
}

export function evaluateSensitiveAuditEvent(
  operation: DbChangeOperation,
  resource: string,
  diffs: AuditFieldDiff[]
): { isSensitive: boolean; reason: string | null } {
  if (operation === 'DELETE') {
    return {
      isSensitive: true,
      reason: `Xóa bản ghi trong bảng ${SYSTEM_AUDIT_RESOURCE_LABELS[resource] || resource}`,
    };
  }

  if (SENSITIVE_RESOURCES.has(resource)) {
    return {
      isSensitive: true,
      reason: `Thay đổi dữ liệu tài chính / định mức (${SYSTEM_AUDIT_RESOURCE_LABELS[resource] || resource})`,
    };
  }

  if (resource === 'users') {
    const hit = diffs.find((d) => SENSITIVE_USER_FIELDS.has(d.field));
    if (hit) {
      return {
        isSensitive: true,
        reason: `Thay đổi thông tin nhạy cảm tài khoản (${hit.label})`,
      };
    }
    if (operation === 'INSERT') {
      return { isSensitive: true, reason: 'Tạo tài khoản nhân sự mới' };
    }
  }

  if (resource === 'job_assignments') {
    const hit = diffs.find((d) => SENSITIVE_JOB_ASSIGNMENT_FIELDS.has(d.field));
    if (hit) {
      return {
        isSensitive: true,
        reason: `Điều chỉnh phân công / thù lao (${hit.label})`,
      };
    }
  }

  return { isSensitive: false, reason: null };
}

export function buildAuditEventSummary(
  operation: DbChangeOperation,
  resource: string,
  diffs: AuditFieldDiff[],
  normalizedDetails: Record<string, any> | null
): string {
  const resourceLabel = SYSTEM_AUDIT_RESOURCE_LABELS[resource] || resource;
  const opVerb =
    operation === 'INSERT'
      ? 'Thêm mới'
      : operation === 'UPDATE'
      ? 'Cập nhật'
      : operation === 'DELETE'
      ? 'Xóa'
      : 'Thao tác';

  const subject =
    normalizedDetails?.title ||
    normalizedDetails?.name ||
    normalizedDetails?.code ||
    normalizedDetails?.reason ||
    '';

  const subjectStr = subject ? ` "${String(subject).slice(0, 60)}"` : '';

  if (operation === 'UPDATE' && diffs.length > 0) {
    const preview = diffs
      .slice(0, 3)
      .map((d) => `${d.label}: ${d.oldValue} → ${d.newValue}`)
      .join(' · ');
    const more = diffs.length > 3 ? ` (+${diffs.length - 3} trường)` : '';
    return `${opVerb} ${resourceLabel}${subjectStr} — ${preview}${more}`;
  }

  if (diffs.length > 0) {
    const preview = diffs
      .slice(0, 3)
      .map((d) => `${d.label}: ${operation === 'DELETE' ? d.oldValue : d.newValue}`)
      .join(' · ');
    return `${opVerb} ${resourceLabel}${subjectStr} — ${preview}`;
  }

  return `${opVerb} dữ liệu trong ${resourceLabel}${subjectStr}`;
}

export function parseRawAuditEvent(
  raw: {
    id: string;
    created_at: string;
    action: string;
    resource: string;
    resource_id?: string | null;
    user_id?: string | null;
    user_name?: string | null;
    details?: string | null;
  },
  actorMeta?: { name?: string; role?: string; department?: string | null }
): SystemAuditEvent {
  const operation = classifyDbOperation(raw.action);
  let parsed: Record<string, any> | null = null;
  if (raw.details) {
    try {
      const obj = JSON.parse(raw.details);
      parsed = normalizeAuditDetails(obj);
    } catch {
      parsed = null;
    }
  }

  const diffs = extractAuditFieldDiffs(operation, parsed);
  const { isSensitive, reason } = evaluateSensitiveAuditEvent(operation, raw.resource, diffs);
  const summary = buildAuditEventSummary(operation, raw.resource, diffs, parsed);

  return {
    id: raw.id,
    createdAt: raw.created_at,
    operation,
    action: raw.action,
    resource: raw.resource,
    resourceLabel: SYSTEM_AUDIT_RESOURCE_LABELS[raw.resource] || raw.resource,
    resourceId: raw.resource_id || null,
    actorId: raw.user_id || null,
    actorName: actorMeta?.name || raw.user_name || 'Hệ thống',
    actorRole: actorMeta?.role || 'SYSTEM',
    actorDepartment: actorMeta?.department || null,
    isSensitive,
    sensitiveReason: reason,
    summary,
    diffs,
    rawDetails: parsed,
  };
}

export function evaluateSessionAuditRows(
  users: Array<{
    id: string;
    name: string;
    email: string;
    role: string;
    department?: string | null;
    is_active?: boolean;
    phone?: string | null;
    bank_name?: string | null;
    bank_number?: string | null;
    must_complete_onboarding?: boolean;
    session_token?: string | null;
    device_info?: string | null;
    ip_address?: string | null;
    last_activity?: string | null;
    session_expires_at?: string | null;
  }>,
  nowIso: string = new Date().toISOString()
): SessionAuditRow[] {
  const nowMs = dayjs(nowIso).valueOf();

  return users.map((u) => {
    const expiresMs = u.session_expires_at ? dayjs(u.session_expires_at).valueOf() : 0;
    const isSessionActive = Boolean(
      u.is_active !== false && u.session_token && (!u.session_expires_at || expiresMs > nowMs)
    );

    const missingProfileFields: string[] = [];
    if (u.is_active !== false && u.role !== 'SUPER_ADMIN') {
      if (!u.phone?.trim()) missingProfileFields.push('Số điện thoại');
      if (!u.bank_name?.trim()) missingProfileFields.push('Tên ngân hàng');
      if (!u.bank_number?.trim()) missingProfileFields.push('Số tài khoản');
    }

    return {
      userId: u.id,
      name: u.name || 'Không rõ tên',
      email: u.email || '',
      role: u.role || 'EMPLOYEE',
      department: u.department || 'TECHNICAL',
      isActive: u.is_active !== false,
      isSessionActive,
      deviceInfo: u.device_info || null,
      ipAddress: u.ip_address || null,
      lastActivity: u.last_activity || null,
      sessionExpiresAt: u.session_expires_at || null,
      mustCompleteOnboarding: Boolean(u.must_complete_onboarding),
      missingProfileFields,
    };
  });
}

export function detectBusinessAnomalies(params: {
  todayStr?: string;
  jobs: Array<{
    id: string;
    title: string;
    date: string;
    end_date?: string | null;
    department?: string | null;
    status?: string | null;
    is_active?: boolean;
  }>;
  jobAssignments: Array<{
    id: string;
    job_id: string;
    user_id: string;
    status: string;
    check_in_proof_url?: string | null;
    check_out_proof_url?: string | null;
    is_super_admin_override?: boolean;
    is_active?: boolean;
  }>;
  deviceAssignments: Array<{
    id: string;
    device_id: string;
    operator_id: string;
    job_id?: string | null;
    status: string;
    borrow_date?: string | null;
    is_active?: boolean;
  }>;
  usersById: Map<string, { name: string; department?: string | null }>;
  devicesById: Map<string, { name: string; code?: string | null }>;
}): BusinessAnomalyItem[] {
  const todayStr = params.todayStr || dayjs().format('YYYY-MM-DD');
  const anomalies: BusinessAnomalyItem[] = [];
  const jobsById = new Map(params.jobs.map((j) => [j.id, j]));

  // 1. Thiết bị đang mượn quá hạn ngày kết thúc Job
  for (const da of params.deviceAssignments) {
    if (da.is_active === false || da.status !== 'BORROWED') continue;
    const job = da.job_id ? jobsById.get(da.job_id) : undefined;
    const dueDate =
      (job?.end_date || job?.date || (da.borrow_date ? String(da.borrow_date).slice(0, 10) : '')) || '';
    if (dueDate && dueDate < todayStr) {
      const device = params.devicesById.get(da.device_id);
      const operator = params.usersById.get(da.operator_id);
      anomalies.push({
        id: `overdue-dev-${da.id}`,
        category: 'OVERDUE_DEVICE',
        severity: 'HIGH',
        title: `Thiết bị quá hạn chưa trả: ${device?.name || 'Thiết bị'}${device?.code ? ` (${device.code})` : ''}`,
        description: job
          ? `Thuộc Job "${job.title}" kết thúc ngày ${dayjs(dueDate).format('DD/MM/YYYY')} nhưng phiếu vẫn đang ở trạng thái Đang mượn.`
          : `Ngày mượn ${dayjs(dueDate).format('DD/MM/YYYY')} đã qua nhưng chưa hoàn trả về kho.`,
        date: dueDate,
        relatedUser: operator?.name || null,
        relatedDepartment: job?.department || operator?.department || null,
      });
    }
  }

  // 2. Job đã qua ngày nhưng vẫn còn nhân sự chưa hoàn thành
  const activeAssignsByJob = new Map<string, typeof params.jobAssignments>();
  for (const ja of params.jobAssignments) {
    if (ja.is_active === false || ja.status === 'REJECTED') continue;
    const list = activeAssignsByJob.get(ja.job_id) || [];
    list.push(ja);
    activeAssignsByJob.set(ja.job_id, list);
  }

  for (const job of params.jobs) {
    if (job.is_active === false) continue;
    const effectiveEnd = job.end_date || job.date;
    if (!effectiveEnd || effectiveEnd >= todayStr) continue;
    if (job.status === 'COMPLETED') continue;

    const jobAssigns = activeAssignsByJob.get(job.id) || [];
    const pendingAssigns = jobAssigns.filter((a) => a.status !== 'APPROVED');
    if (pendingAssigns.length > 0) {
      const pendingNames = pendingAssigns
        .map((a) => params.usersById.get(a.user_id)?.name)
        .filter(Boolean)
        .slice(0, 3)
        .join(', ');
      anomalies.push({
        id: `past-job-${job.id}`,
        category: 'PAST_INCOMPLETE_JOB',
        severity: 'MEDIUM',
        title: `Job quá ngày chưa hoàn tất: ${job.title}`,
        description: `Kết thúc ngày ${dayjs(effectiveEnd).format('DD/MM/YYYY')}, còn ${pendingAssigns.length}/${jobAssigns.length} nhân sự chưa hoàn thành${pendingNames ? ` (${pendingNames})` : ''}.`,
        date: effectiveEnd,
        relatedUser: pendingNames || null,
        relatedDepartment: job.department || null,
      });
    }
  }

  // 3. Phân công APPROVED thiếu ảnh minh chứng hoặc bị Super Admin Override
  for (const ja of params.jobAssignments) {
    if (ja.is_active === false || ja.status !== 'APPROVED') continue;
    const missingIn = !ja.check_in_proof_url?.trim();
    const missingOut = !ja.check_out_proof_url?.trim();
    const isOverride = Boolean(ja.is_super_admin_override);

    if (missingIn || missingOut || isOverride) {
      const job = jobsById.get(ja.job_id);
      const user = params.usersById.get(ja.user_id);
      const reasons: string[] = [];
      if (isOverride) reasons.push('Duyệt đặc cách (Super Admin Override)');
      if (missingIn) reasons.push('Thiếu ảnh Check-in');
      if (missingOut) reasons.push('Thiếu ảnh Check-out');

      anomalies.push({
        id: `proof-ja-${ja.id}`,
        category: 'MISSING_PROOF_OR_OVERRIDE',
        severity: missingIn || missingOut ? 'HIGH' : 'MEDIUM',
        title: `Phân công đã duyệt cần đối soát: ${job?.title || 'Job'}`,
        description: `${user?.name || 'Nhân sự'} — ${reasons.join(' · ')}.`,
        date: job?.date || null,
        relatedUser: user?.name || null,
        relatedDepartment: job?.department || user?.department || null,
      });
    }
  }

  return anomalies.sort((a, b) => {
    if (a.severity !== b.severity) return a.severity === 'HIGH' ? -1 : 1;
    return (b.date || '').localeCompare(a.date || '');
  });
}

export function buildSecurityHealthChecks(params: {
  supabaseConnected: boolean;
  healthRpcAvailable: boolean;
  dbHealth: DbAuditHealthRpcResult | null;
  probe005PaysAvailable: boolean;
}): SecurityHealthCheckItem[] {
  const checks: SecurityHealthCheckItem[] = [
    {
      key: 'supabase-conn',
      label: 'Kết nối Supabase & Phiên xác thực',
      status: params.supabaseConnected ? 'PASS' : 'FAIL',
      detail: params.supabaseConnected
        ? 'Đã kết nối trực tiếp tới PostgreSQL Supabase.'
        : 'Chưa cấu hình biến môi trường Supabase.',
    },
  ];

  if (params.healthRpcAvailable && params.dbHealth) {
    const h = params.dbHealth;
    const missingRls = h.tables_without_rls || [];
    checks.push({
      key: 'rls-coverage',
      label: 'Row Level Security (RLS) trên các bảng public',
      status: missingRls.length === 0 ? 'PASS' : 'FAIL',
      detail:
        missingRls.length === 0
          ? `${h.tables_rls_enabled}/${h.tables_total} bảng đã bật RLS đầy đủ.`
          : `Có ${missingRls.length} bảng chưa bật RLS: ${missingRls.join(', ')}.`,
    });

    const auditedCount = (h.audited_tables || []).length;
    checks.push({
      key: 'audit-trigger-coverage',
      label: 'Độ phủ Audit Trigger (INSERT / UPDATE / DELETE)',
      status: auditedCount >= 18 ? 'PASS' : auditedCount >= 12 ? 'WARN' : 'FAIL',
      detail: `Đang ghi nhận biến động dữ liệu trên ${auditedCount} bảng (${(h.audited_tables || []).slice(0, 6).join(', ')}${auditedCount > 6 ? '...' : ''}).`,
    });

    const m = h.migrations;
    const m005Ok =
      Boolean(m?.migration_005_rpc_pays) &&
      Boolean(m?.migration_005_safe_proof) &&
      Boolean(m?.migration_005_close_expired);
    checks.push({
      key: 'migration-005',
      label: 'Migration 005 — Vá bảo mật & Phân quyền cột thù lao',
      status: m005Ok ? 'PASS' : 'WARN',
      detail: m005Ok
        ? 'Đầy đủ RPC get_visible_assignment_pays, is_safe_proof_url và close_expired_device_assignment.'
        : 'Thiếu một số hàm bảo mật của migration 005 — cần chạy lại 005_audit_security_and_logic_fixes.sql.',
    });

    checks.push({
      key: 'migration-006',
      label: 'Migration 006 — Quyền chỉ đọc Góp ý cho ADMIN',
      status: m?.migration_006_admin_feedback_policy ? 'PASS' : 'WARN',
      detail: m?.migration_006_admin_feedback_policy
        ? 'Policy allow_select_own_or_admin_feedbacks đã kích hoạt.'
        : 'Chưa thấy policy của migration 006 — cần chạy 006_allow_admin_read_feedbacks.sql.',
    });

    checks.push({
      key: 'migration-007',
      label: 'Migration 007 — Realtime Audit Logs & Full Trigger',
      status: m?.migration_007_audit_realtime ? 'PASS' : 'WARN',
      detail: m?.migration_007_audit_realtime
        ? 'Đã bật RPC kiểm toán và publication supabase_realtime cho public.audit_logs.'
        : 'RPC 007 đã chạy nhưng public.audit_logs chưa nằm trong publication supabase_realtime.',
    });
  } else {
    checks.push({
      key: 'migration-005-probe',
      label: 'Migration 005 — RPC bảo mật thù lao (kiểm tra gián tiếp)',
      status: params.probe005PaysAvailable ? 'PASS' : 'WARN',
      detail: params.probe005PaysAvailable
        ? 'RPC get_visible_assignment_pays đang hoạt động trên Supabase.'
        : 'Chưa phát hiện RPC get_visible_assignment_pays — vui lòng chạy migration 005.',
    });

    checks.push({
      key: 'migration-007-missing',
      label: 'Migration 007 — RPC Sức khỏe DB & Full Audit Trigger',
      status: 'WARN',
      detail:
        'Chưa triển khai 007_system_audit_coverage.sql trên Supabase (chưa có RPC get_system_audit_health). Màn hình vẫn đang đọc dữ liệu trực tiếp từ các bảng hiện có.',
    });
  }

  return checks;
}
