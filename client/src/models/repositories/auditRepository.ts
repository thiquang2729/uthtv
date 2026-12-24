import { supabase, fetchAllSupabasePages } from '../../core/supabaseClient';
import { mapAuditLog, normalizeRole } from '../mappers';
import type { AuditLog } from '../entities';

const formatVND = (num: any): string => {
  const n = Number(num);
  if (Number.isNaN(n)) return '0 ₫';
  return `${n.toLocaleString('vi-VN')} ₫`;
};

const formatDateVN = (dateStr?: string): string => {
  if (!dateStr) return '';
  const parts = String(dateStr).slice(0, 10).split('-');
  if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`;
  return String(dateStr);
};

const AUDIT_CONTEXT_KEYS = [
  'user_id',
  'period_id',
  'job_id',
  'device_id',
  'operator_id',
  'title',
  'name',
  'code',
  'month',
  'year',
  'category',
  'ownership',
  'owner_name',
] as const;

const AUDIT_IGNORED_DIFF_KEYS = new Set([
  'updated_at',
  'last_activity',
  'session_token',
  'session_expires_at',
  'device_info',
  'user_agent',
  'ip_address',
]);

/**
 * Chuẩn hóa details JSON của audit_logs để hỗ trợ cả 2 định dạng:
 * 1) Định dạng phẳng / field-level diff của migration 005 ({ fixed_salary: { old, new }, user_id: ... })
 * 2) Định dạng bọc { old: {...}, new: {...} } từ các bản ghi cũ của migration 002
 */
export function normalizeAuditDetails(parsed: any): any {
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return parsed;
  }

  const keys = Object.keys(parsed);
  const isWrappedInsert =
    keys.length === 1 && keys[0] === 'new' && parsed.new && typeof parsed.new === 'object';
  if (isWrappedInsert) {
    return parsed.new;
  }

  const isWrappedDelete =
    keys.length === 1 && keys[0] === 'old' && parsed.old && typeof parsed.old === 'object';
  if (isWrappedDelete) {
    return parsed.old;
  }

  const isWrappedUpdate =
    keys.length === 2 &&
    parsed.old &&
    typeof parsed.old === 'object' &&
    parsed.new &&
    typeof parsed.new === 'object';
  if (!isWrappedUpdate) {
    return parsed;
  }

  const normalized: Record<string, any> = {};
  const allKeys = new Set([...Object.keys(parsed.old), ...Object.keys(parsed.new)]);
  for (const key of allKeys) {
    if (AUDIT_IGNORED_DIFF_KEYS.has(key)) continue;
    const oldVal = parsed.old[key];
    const newVal = parsed.new[key];
    if (JSON.stringify(oldVal) !== JSON.stringify(newVal)) {
      normalized[key] = { old: oldVal, new: newVal };
    }
  }

  for (const ctxKey of AUDIT_CONTEXT_KEYS) {
    if (!(ctxKey in normalized) && parsed.new[ctxKey] !== undefined && parsed.new[ctxKey] !== null) {
      normalized[ctxKey] = parsed.new[ctxKey];
    } else if (!(ctxKey in normalized) && parsed.old[ctxKey] !== undefined && parsed.old[ctxKey] !== null) {
      normalized[ctxKey] = parsed.old[ctxKey];
    }
  }

  return normalized;
}

export const auditRepository = {
  findLogs: async (limit: number = 200): Promise<AuditLog[]> => {
    const logsRes = await supabase
      .from('audit_logs')
      .select('*')
      .eq('is_active', true)
      .not('resource', 'in', '("banks","specializations","device_categories","notifications")')
      .neq('action', 'INIT_SYSTEM')
      .order('created_at', { ascending: false })
      .limit(limit);

    if (logsRes.error) throw logsRes.error;
    const rawLogs = logsRes.data || [];
    if (rawLogs.length === 0) return [];

    const salIds = new Set<string>();
    const jaIds = new Set<string>();
    const daIds = new Set<string>();

    for (const r of rawLogs) {
      if (!r.resource_id) continue;
      if (r.resource === 'period_user_salaries') salIds.add(r.resource_id);
      else if (r.resource === 'job_assignments') jaIds.add(r.resource_id);
      else if (r.resource === 'device_assignments') daIds.add(r.resource_id);
    }

    const [
      usersData,
      devicesData,
      jobsData,
      periodsRes,
      periodSalariesRes,
      jobAssignRes,
      devAssignRes,
    ] = await Promise.all([
      fetchAllSupabasePages((from, to) =>
        supabase.from('users').select('id, name, email, role, department').range(from, to)
      ).catch(() => []),
      fetchAllSupabasePages((from, to) =>
        supabase.from('devices').select('id, code, name, category').range(from, to)
      ).catch(() => []),
      fetchAllSupabasePages((from, to) =>
        supabase.from('jobs').select('id, title, date').order('date', { ascending: false }).range(from, to)
      ).catch(() => []),
      supabase.from('salary_periods').select('id, title, month, year').order('year', { ascending: false }).limit(200),
      salIds.size > 0
        ? supabase
            .from('period_user_salaries')
            .select('id, user_id, period_id, fixed_salary, payout_source')
            .in('id', Array.from(salIds))
        : Promise.resolve({ data: [] }),
      jaIds.size > 0
        ? supabase
            .from('job_assignments')
            .select('id, user_id, job_id, role, role_title')
            .in('id', Array.from(jaIds))
        : Promise.resolve({ data: [] }),
      daIds.size > 0
        ? supabase
            .from('device_assignments')
            .select('id, device_id, operator_id, job_id')
            .in('id', Array.from(daIds))
        : Promise.resolve({ data: [] }),
    ]);

    const jaPayMap = new Map<string, number>();
    if (jaIds.size > 0) {
      const { data: payRows } = await supabase
        .rpc('get_visible_assignment_pays', { p_assignment_ids: Array.from(jaIds) })
        .then((res) => res, () => ({ data: null }));
      if (Array.isArray(payRows)) {
        for (const r of payRows as Array<{ id: string; daily_pay: number }>) {
          if (r?.id) jaPayMap.set(r.id, Number(r.daily_pay) || 0);
        }
      }
    }

    const userMap = new Map<string, any>();
    (usersData || []).forEach((u: any) => userMap.set(u.id, u));

    const deviceMap = new Map<string, any>();
    (devicesData || []).forEach((d: any) => deviceMap.set(d.id, d));

    const jobMap = new Map<string, any>();
    (jobsData || []).forEach((j: any) => jobMap.set(j.id, j));

    const periodMap = new Map<string, any>();
    (periodsRes.data || []).forEach((p: any) => periodMap.set(p.id, p));

    const salaryRowMap = new Map<string, any>();
    (periodSalariesRes.data || []).forEach((s: any) => salaryRowMap.set(s.id, s));

    const jobAssignMap = new Map<string, any>();
    (jobAssignRes.data || []).forEach((ja: any) =>
      jobAssignMap.set(ja.id, {
        ...ja,
        daily_pay: jaPayMap.has(ja.id) ? jaPayMap.get(ja.id) : ja.daily_pay,
      })
    );

    const devAssignMap = new Map<string, any>();
    (devAssignRes.data || []).forEach((da: any) => devAssignMap.set(da.id, da));

    const enrichedLogs: AuditLog[] = [];

    for (const raw of rawLogs) {
      const mapped = mapAuditLog(raw);
      const resource = (mapped.resource || mapped.entity || '').toLowerCase();
      const action = mapped.action || '';

      const isSystemActor = !mapped.userId && (!mapped.userName || mapped.userName === 'Hệ thống');
      if (isSystemActor && resource !== 'users') {
        continue;
      }

      let parsed: any = null;
      if (mapped.details && mapped.details.trim().startsWith('{')) {
        try {
          parsed = normalizeAuditDetails(JSON.parse(mapped.details));
        } catch {
          parsed = null;
        }
      }

      if (
        isSystemActor &&
        resource === 'users' &&
        (mapped.resourceId === '11111111-1111-4111-8111-111111111111' ||
          mapped.resourceId === '22222222-2222-4222-8222-222222222222')
      ) {
        continue;
      }

      if (
        resource === 'salary_periods' &&
        (action === 'CREATE_PERIOD' || action === 'INSERT_SALARY_PERIODS') &&
        parsed?.status === 'DRAFT'
      ) {
        continue;
      }

      if (
        resource === 'devices' &&
        action === 'UPDATE_DEVICES' &&
        parsed &&
        Object.keys(parsed).length === 1 &&
        parsed.status
      ) {
        continue;
      }

      const actorUser = mapped.userId ? userMap.get(mapped.userId) : undefined;
      mapped.userName = actorUser?.name || mapped.userName || 'Quản trị viên';
      mapped.userRole = actorUser ? normalizeRole(actorUser.role) : 'ADMIN';

      const getUserName = (uid?: string) => {
        if (!uid) return 'Nhân sự';
        return userMap.get(uid)?.name || 'Nhân sự';
      };

      const getDeviceLabel = (did?: string, fallbackObj?: any) => {
        if (did && deviceMap.has(did)) {
          const d = deviceMap.get(did);
          return `[${d.code}] ${d.name}`;
        }
        if (fallbackObj?.code || fallbackObj?.name) {
          return `[${fallbackObj.code || 'TB'}] ${fallbackObj.name || ''}`.trim();
        }
        return 'Thiết bị';
      };

      const getJobTitle = (jid?: string, fallbackObj?: any) => {
        if (jid && jobMap.has(jid)) {
          const j = jobMap.get(jid);
          return `${j.title} (${formatDateVN(j.date)})`;
        }
        if (fallbackObj?.title) {
          return `${fallbackObj.title}${fallbackObj.date ? ` (${formatDateVN(fallbackObj.date)})` : ''}`;
        }
        return 'Job sản xuất';
      };

      const getPeriodLabel = (pid?: string, fallbackObj?: any) => {
        if (pid && periodMap.has(pid)) {
          const p = periodMap.get(pid);
          return p.title || `Tháng ${p.month}/${p.year}`;
        }
        if (fallbackObj?.title) return fallbackObj.title;
        if (fallbackObj?.month && fallbackObj?.year) return `Kỳ lương Tháng ${fallbackObj.month}/${fallbackObj.year}`;
        return 'Kỳ lương tháng';
      };

      if (resource === 'period_user_salaries') {
        mapped.actionCategory = 'PAYROLL';
        mapped.entityLabel = 'Bảng lương nhân sự';
        const salRow = mapped.resourceId ? salaryRowMap.get(mapped.resourceId) : undefined;
        const targetUid = parsed?.user_id || salRow?.user_id;
        const targetPid = parsed?.period_id || salRow?.period_id;
        const targetName = getUserName(targetUid);
        const periodLabel = getPeriodLabel(targetPid);

        if (parsed?.fixed_salary && typeof parsed.fixed_salary === 'object' && 'new' in parsed.fixed_salary) {
          mapped.actionLabel = 'Chỉnh sửa lương cứng';
          mapped.summary = `Điều chỉnh lương cứng của ${targetName} (${periodLabel}): ${formatVND(parsed.fixed_salary.old)} → ${formatVND(parsed.fixed_salary.new)}`;
        } else if (parsed?.payout_source && typeof parsed.payout_source === 'object' && 'new' in parsed.payout_source) {
          mapped.actionLabel = 'Đổi nguồn chi lương';
          mapped.summary = `Thay đổi nguồn chi lương của ${targetName} (${periodLabel}): "${parsed.payout_source.old || 'Mặc định'}" → "${parsed.payout_source.new}"`;
        } else if (typeof parsed?.fixed_salary === 'number') {
          mapped.actionLabel = 'Thiết lập lương cứng';
          mapped.summary = `Thiết lập lương cứng của ${targetName} (${periodLabel}): ${formatVND(parsed.fixed_salary)}${parsed.payout_source ? ` · Nguồn chi: ${parsed.payout_source}` : ''}`;
        } else {
          mapped.actionLabel = 'Cập nhật lương tháng';
          mapped.summary = `Cập nhật cấu hình lương tháng của ${targetName} (${periodLabel})`;
        }
      } else if (resource === 'direct_payouts') {
        mapped.actionCategory = 'PAYROLL';
        mapped.entityLabel = 'Thưởng & Phụ cấp';
        const targetName = getUserName(parsed?.user_id);
        const amount = parsed?.amount?.new ?? parsed?.amount ?? 0;
        const reason = parsed?.reason?.new ?? parsed?.reason ?? '';

        if (action.startsWith('DELETE')) {
          mapped.actionLabel = 'Xóa khoản thưởng';
          mapped.summary = `Xóa khoản chi thưởng / phụ cấp ${formatVND(amount)} của ${targetName}${reason ? ` (${reason})` : ''}`;
        } else if (action.startsWith('UPDATE')) {
          mapped.actionLabel = 'Sửa khoản thưởng';
          mapped.summary = `Cập nhật khoản chi thưởng / phụ cấp của ${targetName} thành ${formatVND(amount)}${reason ? ` — Lý do: "${reason}"` : ''}`;
        } else {
          mapped.actionLabel = 'Thêm thưởng / phụ cấp';
          mapped.summary = `Thêm khoản thưởng / chi trực tiếp +${formatVND(amount)} cho ${targetName}${reason ? ` — Nội dung: "${reason}"` : ''}`;
        }
      } else if (resource === 'salary_periods') {
        mapped.actionCategory = 'PAYROLL';
        mapped.entityLabel = 'Kỳ lương tháng';
        const periodLabel = getPeriodLabel(mapped.resourceId, parsed);

        if (action === 'APPROVE_PAYROLL' || parsed?.status?.new === 'APPROVED' || parsed?.is_locked?.new === true) {
          mapped.actionLabel = 'Duyệt & Khóa bảng lương';
          mapped.summary = `Phê duyệt và khóa sổ ${periodLabel}`;
        } else if (parsed?.is_locked?.new === false) {
          mapped.actionLabel = 'Mở khóa bảng lương';
          mapped.summary = `Mở khóa ${periodLabel} để điều chỉnh số liệu`;
        } else {
          mapped.actionLabel = 'Cập nhật kỳ lương';
          mapped.summary = `Cập nhật trạng thái ${periodLabel}`;
        }
      } else if (resource === 'payout_routings') {
        mapped.actionCategory = 'PAYROLL';
        mapped.entityLabel = 'Luồng chi trả';
        const source = parsed?.source_name?.new ?? parsed?.source_name ?? 'Nguồn chi';
        const delegate = parsed?.delegate_recipient?.new ?? parsed?.delegate_recipient ?? '';
        const total = parsed?.total_amount?.new ?? parsed?.total_amount ?? 0;
        mapped.actionLabel = 'Điều phối luồng chi';
        mapped.summary = `Cập nhật luồng chi "${source}"${delegate ? ` — Đại diện nhận: ${delegate}` : ''}${total ? ` (Tổng: ${formatVND(total)})` : ''}`;
      } else if (resource === 'devices') {
        mapped.actionCategory = 'DEVICE';
        mapped.entityLabel = 'Kho thiết bị';
        const devLabel = getDeviceLabel(mapped.resourceId, parsed);

        if (action.startsWith('INSERT')) {
          mapped.actionLabel = 'Thêm thiết bị mới';
          const cat = parsed?.category ? ` · Phân loại: ${parsed.category}` : '';
          const own = parsed?.ownership === 'PERSONAL' ? `Cá nhân (${parsed?.owner_name || ''})` : 'Media UTH';
          mapped.summary = `Thêm thiết bị mới vào kho: ${devLabel}${cat} · Nguồn gốc: ${own}`;
        } else if (action.startsWith('DELETE')) {
          mapped.actionLabel = 'Xóa thiết bị';
          mapped.summary = `Xóa thiết bị ${devLabel} khỏi danh mục kho`;
        } else {
          mapped.actionLabel = 'Cập nhật thiết bị';
          const changes: string[] = [];
          if (parsed?.name?.new) changes.push(`Tên: "${parsed.name.new}"`);
          if (parsed?.status?.new) changes.push(`Trạng thái: ${parsed.status.new}`);
          if (parsed?.notes?.new) changes.push(`Vị trí: "${parsed.notes.new}"`);
          mapped.summary = `Chỉnh sửa thiết bị ${devLabel}${changes.length ? ` (${changes.join(' · ')})` : ''}`;
        }
      } else if (resource === 'device_assignments') {
        mapped.actionCategory = 'DEVICE';
        mapped.entityLabel = 'Mượn - Trả thiết bị';
        const daRow = mapped.resourceId ? devAssignMap.get(mapped.resourceId) : undefined;
        const devId = parsed?.device_id || daRow?.device_id;
        const opId = parsed?.operator_id || daRow?.operator_id;
        const jobId = parsed?.job_id || daRow?.job_id;
        const devLabel = getDeviceLabel(devId);
        const opName = getUserName(opId);
        const jobLabel = jobId ? getJobTitle(jobId) : '';

        if (action === 'RETURN_DEVICE' || parsed?.status?.new === 'RETURNED' || parsed?.status?.new === 'ISSUE') {
          mapped.actionLabel = parsed?.status?.new === 'ISSUE' ? 'Trả máy (Báo hỏng)' : 'Thu hồi thiết bị';
          const note = parsed?.return_note?.new ?? parsed?.return_note;
          mapped.summary = `Xác nhận hoàn trả thiết bị ${devLabel} từ ${opName}${note ? ` — Ghi chú: "${note}"` : ''}`;
        } else {
          mapped.actionLabel = 'Bàn giao thiết bị';
          mapped.summary = `Bàn giao thiết bị ${devLabel} cho ${opName} phụ trách${jobLabel ? ` tại Job "${jobLabel}"` : ''}`;
        }
      } else if (resource === 'device_maintenance_logs') {
        mapped.actionCategory = 'DEVICE';
        mapped.entityLabel = 'Bảo trì máy móc';
        const devLabel = getDeviceLabel(parsed?.device_id);
        if (parsed?.status?.new === 'FIXED' || parsed?.status === 'FIXED') {
          mapped.actionLabel = 'Hoàn tất sửa máy';
          mapped.summary = `Xác nhận đã sửa chữa xong thiết bị ${devLabel} — Khôi phục trạng thái Sẵn sàng`;
        } else if (action.startsWith('DELETE')) {
          mapped.actionLabel = 'Xóa phiếu bảo trì';
          mapped.summary = `Xóa phiếu nhật ký bảo trì của thiết bị ${devLabel}`;
        } else {
          mapped.actionLabel = 'Báo bảo trì thiết bị';
          const desc = parsed?.issue_description?.new ?? parsed?.issue_description ?? 'Cần kiểm tra kỹ thuật';
          const cost = Number(parsed?.repair_cost?.new ?? parsed?.repair_cost ?? 0);
          mapped.summary = `Báo cáo bảo trì thiết bị ${devLabel}: "${desc}"${cost > 0 ? ` · Chi phí dự kiến: ${formatVND(cost)}` : ''}`;
        }
      } else if (resource === 'jobs') {
        mapped.actionCategory = 'JOB';
        mapped.entityLabel = 'Lịch sản xuất Job';
        const jobLabel = getJobTitle(mapped.resourceId, parsed);

        if (action.startsWith('INSERT')) {
          mapped.actionLabel = 'Tạo Job mới';
          const loc = parsed?.location ? ` · Địa điểm: ${parsed.location}` : '';
          const shift = parsed?.shift_time ? ` · Ca: ${parsed.shift_time}` : '';
          mapped.summary = `Tạo Job mới: "${jobLabel}"${loc}${shift}`;
        } else if (action.startsWith('DELETE')) {
          mapped.actionLabel = 'Xóa Job';
          mapped.summary = `Xóa Job "${jobLabel}" khỏi lịch sản xuất`;
        } else {
          mapped.actionLabel = 'Cập nhật Job';
          mapped.summary = `Cập nhật thông tin Job "${jobLabel}"`;
        }
      } else if (resource === 'job_assignments') {
        mapped.actionCategory = 'JOB';
        mapped.entityLabel = 'Chấm công theo Job';
        const jaRow = mapped.resourceId ? jobAssignMap.get(mapped.resourceId) : undefined;
        const targetUid = parsed?.user_id || jaRow?.user_id;
        const targetJobId = parsed?.job_id || jaRow?.job_id;
        const targetName = getUserName(targetUid);
        const jobLabel = getJobTitle(targetJobId);

        if (action === 'RECORD_DAILY_JOB' || action.startsWith('INSERT')) {
          mapped.actionLabel = 'Phân công & Chấm công';
          const role = parsed?.role_title || parsed?.role || jaRow?.role_title || jaRow?.role || 'Thành viên';
          const pay = parsed?.daily_pay ?? jaRow?.daily_pay ?? 0;
          mapped.summary = `Phân công ${targetName} vào Job "${jobLabel}" — Nhiệm vụ: ${role} · Thù lao: +${formatVND(pay)}`;
        } else if (action.startsWith('DELETE')) {
          mapped.actionLabel = 'Gỡ phân công Job';
          mapped.summary = `Gỡ phân công của ${targetName} khỏi Job "${jobLabel}"`;
        } else if (parsed?.daily_pay && typeof parsed.daily_pay === 'object' && 'new' in parsed.daily_pay) {
          mapped.actionLabel = 'Sửa thù lao Job';
          mapped.summary = `Điều chỉnh đơn giá thù lao của ${targetName} tại Job "${jobLabel}": ${formatVND(parsed.daily_pay.old)} → ${formatVND(parsed.daily_pay.new)}`;
        } else if (parsed?.status && typeof parsed.status === 'object' && 'new' in parsed.status) {
          const newSt = parsed.status.new;
          mapped.actionLabel = newSt === 'APPROVED' ? 'Duyệt chấm công' : 'Từ chối chấm công';
          mapped.summary = `${newSt === 'APPROVED' ? 'Phê duyệt' : 'Từ chối'} khoản chấm công của ${targetName} tại Job "${jobLabel}"`;
        } else {
          mapped.actionLabel = 'Cập nhật chấm công';
          mapped.summary = `Cập nhật phân công của ${targetName} tại Job "${jobLabel}"`;
        }
      } else if (resource === 'job_media_deliverables') {
        mapped.actionCategory = 'JOB';
        mapped.entityLabel = 'Sản phẩm Media';
        const title = parsed?.title?.new ?? parsed?.title ?? 'Ấn phẩm Media';
        const jobLabel = parsed?.job_id ? getJobTitle(parsed.job_id) : '';
        if (action.startsWith('INSERT')) {
          mapped.actionLabel = 'Nộp sản phẩm Media';
          mapped.summary = `Nộp sản phẩm bàn giao "${title}"${jobLabel ? ` cho Job "${jobLabel}"` : ''}`;
        } else if (action.startsWith('DELETE')) {
          mapped.actionLabel = 'Xóa sản phẩm Media';
          mapped.summary = `Xóa sản phẩm bàn giao "${title}"`;
        } else {
          const st = parsed?.status?.new ?? parsed?.status ?? '';
          mapped.actionLabel = 'Duyệt sản phẩm Media';
          mapped.summary = `Cập nhật trạng thái sản phẩm "${title}"${st ? ` → ${st}` : ''}`;
        }
      } else if (resource === 'campaigns') {
        mapped.actionCategory = 'JOB';
        mapped.entityLabel = 'Chiến dịch truyền thông';
        const name = parsed?.name?.new ?? parsed?.name ?? 'Chiến dịch';
        if (action.startsWith('DELETE')) {
          mapped.actionLabel = 'Xóa chiến dịch';
          mapped.summary = `Xóa chiến dịch truyền thông "${name}"`;
        } else {
          mapped.actionLabel = 'Tạo chiến dịch mới';
          mapped.summary = `Tạo chiến dịch truyền thông mới: "${name}"`;
        }
      } else if (resource === 'users') {
        mapped.actionCategory = 'PERSONNEL';
        mapped.entityLabel = 'Hồ sơ nhân sự';
        const targetName = parsed?.name?.new || parsed?.name || getUserName(mapped.resourceId);

        if (action.startsWith('INSERT') || action === 'CREATE_USER') {
          mapped.actionLabel = 'Thêm nhân sự mới';
          const dept = parsed?.department ? ` · Ban: ${parsed.department}` : '';
          const sal = Number(parsed?.base_salary || 0) > 0 ? ` · Lương cứng: ${formatVND(parsed.base_salary)}` : '';
          mapped.summary = `Tạo tài khoản nhân sự mới: ${targetName} (${parsed?.email || ''}${dept}${sal})`;
        } else if (parsed?.base_salary && typeof parsed.base_salary === 'object' && 'new' in parsed.base_salary) {
          mapped.actionCategory = 'PAYROLL';
          mapped.actionLabel = 'Chỉnh lương cơ bản';
          mapped.summary = `Điều chỉnh lương cứng mặc định của ${targetName}: ${formatVND(parsed.base_salary.old)} → ${formatVND(parsed.base_salary.new)}`;
        } else if (parsed?.role && typeof parsed.role === 'object' && 'new' in parsed.role) {
          mapped.actionLabel = 'Phân quyền nhân sự';
          mapped.summary = `Thay đổi vai trò của ${targetName}: ${parsed.role.old} → ${parsed.role.new}`;
        } else if (
          (parsed?.is_active && typeof parsed.is_active === 'object' && 'new' in parsed.is_active) ||
          (parsed?.active && typeof parsed.active === 'object' && 'new' in parsed.active)
        ) {
          const isNowActive = Boolean(parsed?.is_active?.new ?? parsed?.active?.new);
          mapped.actionLabel = isNowActive ? 'Mở khóa nhân sự' : 'Xóa / Khóa nhân sự';
          mapped.summary = isNowActive
            ? `Khôi phục trạng thái hoạt động tài khoản của ${targetName}`
            : `Chuyển trạng thái khóa tài khoản (ngừng hoạt động) đối với ${targetName}`;
        } else {
          mapped.actionLabel = 'Cập nhật hồ sơ';
          const fields: string[] = [];
          if (parsed?.bank_number || parsed?.bank_name) fields.push('thông tin ngân hàng');
          if (parsed?.phone) fields.push('số điện thoại');
          if (parsed?.department) fields.push('ban chuyên môn');
          if (parsed?.name) fields.push('họ tên');
          mapped.summary = `Cập nhật ${fields.length > 0 ? fields.join(', ') : 'hồ sơ cá nhân'} của ${targetName}`;
        }
      } else {
        mapped.actionCategory = 'PERSONNEL';
        mapped.entityLabel = resource;
        mapped.actionLabel = action;
        mapped.summary = mapped.details || 'Thao tác quản trị hệ thống';
      }

      enrichedLogs.push(mapped);
    }

    return enrichedLogs;
  },
};
