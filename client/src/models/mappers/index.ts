import type {
  User,
  UserRole,
  Bank,
  Specialization,
  DeviceCategory,
  Campaign,
  SalaryPeriod,
  PayoutRouting,
  Job,
  JobAssignment,
  JobMediaDeliverable,
  Device,
  DeviceAssignment,
  DeviceMaintenanceLog,
  NotificationItem,
  AuditLog,
  JobLevelSetting,
} from '../entities';

export const normalizeRole = (role?: string | null): UserRole => {
  if (role === 'SUPER_ADMIN' || role === 'ADMIN') return role;
  return 'EMPLOYEE';
};

export const mapUser = (u: any): User => {
  const isActive = u?.is_active ?? u?.active ?? true;
  return {
    id: u.id,
    name: u.name || '',
    email: u.email || '',
    role: normalizeRole(u.role),
    department: u.department || '',
    specializationId: u.specialization_id ?? undefined,
    phone: u.phone ?? undefined,
    zaloUrl: u.zalo_url ?? undefined,
    avatarUrl: u.avatar_url ?? undefined,
    bankId: u.bank_id ?? undefined,
    bankNumber: u.bank_number ?? undefined,
    bankName: u.bank_name ?? undefined,
    bankHolder: u.bank_holder ?? undefined,
    bankQRCode: u.bank_qr_code ?? undefined,
    baseSalary: Number(u.base_salary) || 0,
    mustCompleteOnboarding: Boolean(u.must_complete_onboarding),
    active: Boolean(isActive),
    isActive: Boolean(isActive),
    sessionToken: u.session_token ?? null,
    deviceInfo: u.device_info ?? null,
    lastActivity: u.last_activity ?? null,
    sessionExpiresAt: u.session_expires_at ?? null,
  };
};

export const mapBank = (b: any): Bank => ({
  id: b.id,
  code: b.code,
  name: b.name,
  shortName: b.short_name ?? undefined,
  binCode: b.bin_code ?? undefined,
  logoUrl: b.logo_url ?? undefined,
  isActive: b.is_active ?? true,
});

export const mapSpecialization = (s: any): Specialization => ({
  id: s.id,
  code: s.code,
  name: s.name,
  description: s.description ?? undefined,
  isActive: s.is_active ?? true,
});

export const mapDeviceCategory = (c: any): DeviceCategory => ({
  id: c.id,
  code: c.code,
  name: c.name,
  description: c.description ?? undefined,
  isActive: c.is_active ?? true,
});

export const mapSalaryPeriod = (p: any): SalaryPeriod => ({
  id: p.id,
  month: p.month,
  year: p.year,
  title: p.title,
  status: p.status || 'DRAFT',
  isLocked: Boolean(p.is_locked ?? p.isLocked),
  isActive: p.is_active ?? true,
  approvedAt: p.approved_at ?? p.approvedAt ?? undefined,
  approvedBy: p.approved_by ?? p.approvedBy ?? undefined,
  notes: p.notes ?? undefined,
});

export const mapPayoutRouting = (r: any): PayoutRouting => ({
  id: r.id,
  periodId: r.period_id ?? r.periodId,
  sourceName: r.source_name ?? r.sourceName,
  totalAmount: Number(r.total_amount ?? r.totalAmount) || 0,
  delegateRecipient: r.delegate_recipient ?? r.delegateRecipient,
  note: r.note ?? undefined,
  isCompleted: Boolean(r.is_completed ?? r.isCompleted),
  isActive: r.is_active ?? true,
});

export const mapDevice = (d: any): Device => {
  const status = d.status === 'BORROWED' ? 'IN_USE' : (d.status || d.condition || 'AVAILABLE');
  return {
    id: d.id,
    code: d.code,
    name: d.name,
    type: d.category || d.type || '',
    category: d.category || d.type || '',
    categoryId: d.category_id ?? undefined,
    ownership: d.ownership || 'UTH_MEDIA',
    ownerId: d.owner_id ?? undefined,
    ownerName: d.owner_name ?? d.ownerName ?? undefined,
    owner: d.owner ? mapUser(d.owner) : undefined,
    condition: status,
    status,
    specs: d.specs ?? undefined,
    notes: d.notes ?? undefined,
    isActive: d.is_active ?? true,
    assignments: Array.isArray(d.assignments) ? d.assignments.map(mapDeviceAssignment) : undefined,
  };
};

export const mapDeviceAssignment = (da: any): DeviceAssignment => ({
  id: da.id,
  jobId: da.job_id ?? da.jobId,
  deviceId: da.device_id ?? da.deviceId,
  operatorId: da.operator_id ?? da.operatorId,
  borrowDate: da.borrow_date ?? da.borrowDate,
  returnDate: da.return_date ?? da.returnDate ?? undefined,
  shiftTime: da.shift_time ?? da.shiftTime ?? undefined,
  status: da.status || 'BORROWED',
  ownershipType:
    da.ownership_type ??
    da.ownershipType ??
    (da.device?.ownership === 'PERSONAL' ? 'PERSONAL' : 'UTH_MEDIA'),
  handoverNote: da.handover_note ?? da.handoverNote ?? undefined,
  returnNote: da.return_note ?? da.returnNote ?? undefined,
  checkInAt: da.check_in_at ?? da.checkInAt ?? undefined,
  checkInLocation: da.check_in_location ?? da.checkInLocation ?? undefined,
  checkInProofUrl: da.check_in_proof_url ?? da.checkInProofUrl ?? undefined,
  checkOutAt: da.check_out_at ?? da.checkOutAt ?? undefined,
  checkOutLocation: da.check_out_location ?? da.checkOutLocation ?? undefined,
  checkOutProofUrl: da.check_out_proof_url ?? da.checkOutProofUrl ?? undefined,
  isActive: da.is_active ?? true,
  device: da.device ? mapDevice(da.device) : null,
  operator: da.operator ? mapUser(da.operator) : undefined,
  job: da.job
    ? {
        id: da.job.id,
        date: da.job.date,
        title: da.job.title,
        location: da.job.location ?? undefined,
        shiftTime: da.job.shift_time ?? undefined,
        status: 'ACTIVE',
        assignments: [],
        deviceAssignments: [],
      }
    : undefined,
});

export const mapJobAssignment = (a: any): JobAssignment => ({
  id: a.id,
  jobId: a.job_id ?? a.jobId,
  userId: a.user_id ?? a.userId,
  role: a.role,
  roleTitle: a.role_title ?? a.roleTitle ?? undefined,
  dailyPay: Number(a.daily_pay ?? a.dailyPay) || 0,
  status: a.status || 'APPROVED',
  checkInAt: a.check_in_at ?? a.checkInAt ?? undefined,
  checkInLocation: a.check_in_location ?? a.checkInLocation ?? undefined,
  checkInProofUrl: a.check_in_proof_url ?? a.checkInProofUrl ?? undefined,
  checkOutAt: a.check_out_at ?? a.checkOutAt ?? undefined,
  checkOutLocation: a.check_out_location ?? a.checkOutLocation ?? undefined,
  checkOutProofUrl: a.check_out_proof_url ?? a.checkOutProofUrl ?? undefined,
  completedAt: a.completed_at ?? a.completedAt ?? undefined,
  isSuperAdminOverride: Boolean(a.is_super_admin_override ?? a.isSuperAdminOverride ?? false),
  isActive: a.is_active ?? true,
  user: a.user ? mapUser(a.user) : undefined,
});

export const mapCampaign = (c: any): Campaign => ({
  id: c.id,
  name: c.name,
  description: c.description ?? undefined,
  startDate: c.start_date ?? undefined,
  endDate: c.end_date ?? undefined,
  isActive: c.is_active ?? true,
  createdAt: c.created_at ?? undefined,
});

export const mapJobDeliverable = (d: any): JobMediaDeliverable => ({
  id: d.id,
  jobId: d.job_id,
  title: d.title,
  driveUrl: d.drive_url,
  editorId: d.editor_id ?? undefined,
  editor: d.editor ? mapUser(d.editor) : undefined,
  status: d.status || 'RAW',
  publishedUrl: d.published_url ?? undefined,
  notes: d.notes ?? undefined,
  isActive: d.is_active ?? true,
  createdAt: d.created_at,
});

export const mapJob = (job: any): Job => {
  const deliverables = Array.isArray(job.deliverables)
    ? job.deliverables.filter((d: any) => d.is_active !== false).map(mapJobDeliverable)
    : [];
  const folderDeliverable = deliverables.find((d) =>
    d.notes?.includes('Thư mục Google Drive nộp bài được gán khi tạo Job')
  );
  const driveFolderUrl =
    job.drive_folder_url ??
    job.driveFolderUrl ??
    folderDeliverable?.driveUrl ??
    undefined;

  const assignments = Array.isArray(job.assignments)
    ? job.assignments.filter((a: any) => a.is_active !== false && a.isActive !== false).map(mapJobAssignment)
    : [];
  const maxParticipants =
    job.max_participants != null
      ? Number(job.max_participants)
      : job.maxParticipants != null
      ? Number(job.maxParticipants)
      : null;
  const allAssignmentsApproved =
    assignments.length > 0 &&
    (!maxParticipants || assignments.length >= maxParticipants) &&
    assignments.every((a) => a.status === 'APPROVED');

  let rawShiftTime: string | undefined = job.shift_time ?? job.shiftTime ?? undefined;
  let parsedEndDate: string | undefined = job.end_date ?? job.endDate ?? undefined;

  if (rawShiftTime) {
    const endMatch = /\s*·\s*Đến\s+(\d{2})\/(\d{2})\/(\d{4})/i.exec(rawShiftTime);
    if (endMatch) {
      if (!parsedEndDate) {
        parsedEndDate = `${endMatch[3]}-${endMatch[2]}-${endMatch[1]}`;
      }
      rawShiftTime = rawShiftTime.replace(endMatch[0], '').trim() || undefined;
    }
  }

  return {
    id: job.id,
    date: job.date,
    endDate: parsedEndDate || job.date,
    title: job.title,
    location: job.location ?? undefined,
    shiftTime: rawShiftTime,
    campaignId: job.campaign_id ?? undefined,
    campaign: job.campaign ?? undefined,
    driveFolderUrl,
    level: job.level || 'OTHER',
    maxParticipants,
    department: job.department || 'TECHNICAL',
    status:
      job.is_active === false
        ? 'INACTIVE'
        : job.status === 'COMPLETED' || allAssignmentsApproved
        ? 'COMPLETED'
        : 'ACTIVE',
    isActive: job.is_active ?? true,
    deviceAssignments: Array.isArray(job.device_assignments)
      ? job.device_assignments.filter((da: any) => da.is_active !== false && da.isActive !== false).map(mapDeviceAssignment)
      : [],
    assignments,
    deliverables,
  };
};

export const mapMaintenanceLog = (m: any): DeviceMaintenanceLog => ({
  id: m.id,
  deviceId: m.device_id,
  reportedBy: m.reported_by ?? undefined,
  responsibleUserId: m.responsible_user_id ?? undefined,
  issueDescription: m.issue_description,
  repairCost: Number(m.repair_cost) || 0,
  repairVendor: m.repair_vendor ?? undefined,
  status: m.status || 'IN_PROGRESS',
  sentDate: m.sent_date ?? undefined,
  returnedDate: m.returned_date ?? undefined,
  notes: m.notes ?? undefined,
  isActive: m.is_active ?? true,
  createdAt: m.created_at,
  device: m.device ? mapDevice(m.device) : null,
  reporter: m.reporter ? mapUser(m.reporter) : undefined,
  responsibleUser: m.responsible_user ? mapUser(m.responsible_user) : undefined,
});

export const mapNotification = (n: any): NotificationItem => ({
  id: n.id,
  userId: n.user_id,
  title: n.title,
  content: n.content,
  type: n.type || 'SYSTEM',
  isRead: Boolean(n.is_read),
  actionUrl: n.action_url ?? undefined,
  isActive: n.is_active ?? true,
  createdAt: n.created_at,
});

export const mapAuditLog = (log: any): AuditLog => ({
  id: log.id,
  action: log.action,
  entity: log.resource,
  entityId: log.resource_id ?? undefined,
  resource: log.resource,
  resourceId: log.resource_id ?? undefined,
  userId: log.user_id ?? undefined,
  userName: log.user_name ?? undefined,
  details: log.details ?? undefined,
  isActive: log.is_active ?? true,
  createdAt: log.created_at,
});

export const mapJobLevelSetting = (l: any): JobLevelSetting => ({
  id: l.id,
  code: l.code,
  name: l.name || l.code,
  description: l.description ?? undefined,
  defaultPay: Number(l.default_pay ?? l.defaultPay) || 0,
  color: l.color || 'blue',
  icon: l.icon || '⭐',
  isActive: l.is_active ?? l.isActive ?? true,
  sortOrder: Number(l.sort_order ?? l.sortOrder) || 0,
});
