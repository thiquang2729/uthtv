export type UserRole = 'SUPER_ADMIN' | 'ADMIN' | 'EMPLOYEE';

export interface Bank {
  id: string;
  code: string;
  name: string;
  shortName?: string;
  binCode?: string;
  logoUrl?: string;
  isActive: boolean;
}

export interface Specialization {
  id: string;
  code: string;
  name: string;
  description?: string;
  isActive: boolean;
}

export interface DeviceCategory {
  id: string;
  code: string;
  name: string;
  description?: string;
  isActive: boolean;
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  department: string;
  specializationId?: string;
  phone?: string;
  zaloUrl?: string;
  avatarUrl?: string;
  bankId?: string;
  bankNumber?: string;
  bankName?: string;
  bankHolder?: string;
  bankQRCode?: string;
  baseSalary: number;
  mustCompleteOnboarding?: boolean;
  active: boolean;
  isActive: boolean;
  sessionToken?: string | null;
  deviceInfo?: string | null;
  lastActivity?: string | null;
  sessionExpiresAt?: string | null;
}

export interface SalaryPeriod {
  id: string;
  month: number;
  year: number;
  title: string;
  status: 'DRAFT' | 'IN_REVIEW' | 'APPROVED' | 'PAID';
  isLocked: boolean;
  isActive?: boolean;
  approvedAt?: string;
  approvedBy?: string;
  notes?: string;
}

export interface MatrixRow {
  userId: string;
  userName?: string;
  name: string;
  userRole?: string;
  role: string;
  department: string;
  bankNumber?: string;
  bankName?: string;
  bankHolder?: string;
  fixedSalary: number;
  dailyData: Record<number, { amount: number; jobs: any[] }>;
  totalWorkDays: number;
  totalVariablePay: number;
  directPayouts: any[];
  totalDirectPayout: number;
  totalSalary: number;
  totalIncome?: number;
  payoutSource: string;
  delegateNote?: string;
  jobsCount?: number;
}

export interface MatrixSummary {
  totalFixedSalary: number;
  totalVariableSalary: number;
  totalDirectSalary: number;
  grandTotal: number;
  totalMembers: number;
  totalActiveJobs: number;
}

export interface PayoutRouting {
  id: string;
  periodId: string;
  sourceName: string;
  totalAmount: number;
  delegateRecipient: string;
  note?: string;
  isCompleted: boolean;
  isActive?: boolean;
}

export interface MatrixResponse {
  period: SalaryPeriod | null;
  month: number;
  year: number;
  daysInMonth: number;
  days: number[];
  rows: MatrixRow[];
  summary: MatrixSummary;
  payoutRoutings: PayoutRouting[];
  jobs?: {
    id: string;
    title: string;
    date: string;
    shiftTime?: string;
    location?: string;
    assignments: {
      id?: string;
      assignmentId?: string;
      userId: string;
      dailyPay: number;
      roleTitle?: string;
      role?: string;
      status: string;
      checkInAt?: string;
      checkInLocation?: string;
      checkInProofUrl?: string;
      checkOutAt?: string;
      checkOutLocation?: string;
      checkOutProofUrl?: string;
      completedAt?: string;
      isSuperAdminOverride?: boolean;
    }[];
  }[];
}

export interface JobAssignment {
  id: string;
  jobId: string;
  userId: string;
  role: string;
  roleTitle?: string;
  dailyPay: number;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  checkInAt?: string;
  checkInLocation?: string;
  checkInProofUrl?: string;
  checkOutAt?: string;
  checkOutLocation?: string;
  checkOutProofUrl?: string;
  completedAt?: string;
  isSuperAdminOverride?: boolean;
  isActive?: boolean;
  user?: User;
  job?: Job;
}

export interface Campaign {
  id: string;
  name: string;
  description?: string;
  startDate?: string;
  endDate?: string;
  isActive: boolean;
  createdAt?: string;
}

export interface JobMediaDeliverable {
  id: string;
  jobId: string;
  title: string;
  driveUrl: string;
  editorId?: string;
  editor?: User;
  status: 'RAW' | 'EDITING' | 'APPROVED' | 'PUBLISHED';
  publishedUrl?: string;
  notes?: string;
  isActive: boolean;
  createdAt: string;
}

export interface DeviceAssignment {
  id: string;
  jobId: string;
  deviceId: string;
  operatorId: string;
  borrowDate: string;
  returnDate?: string;
  shiftTime?: string;
  status: 'BORROWED' | 'RETURNED' | 'ISSUE';
  ownershipType?: 'UTH_MEDIA' | 'PERSONAL';
  handoverNote?: string;
  returnNote?: string;
  checkInAt?: string;
  checkInLocation?: string;
  checkInProofUrl?: string;
  checkOutAt?: string;
  checkOutLocation?: string;
  checkOutProofUrl?: string;
  isActive?: boolean;
  device?: Device | null;
  operator?: User;
  job?: Job;
}

export interface Job {
  id: string;
  campaignId?: string;
  date: string;
  endDate?: string;
  title: string;
  location?: string;
  shiftTime?: string;
  description?: string;
  driveFolderUrl?: string;
  level?: 'LEVEL_1' | 'LEVEL_2' | 'OTHER' | string;
  maxParticipants?: number | null;
  department?: 'TECHNICAL' | 'CONTENT' | 'LOGISTICS' | 'ALL' | string;
  status: string;
  isActive?: boolean;
  campaign?: { id: string; name: string };
  assignments: JobAssignment[];
  deviceAssignments: DeviceAssignment[];
  deliverables?: JobMediaDeliverable[];
}

export type JobLevelDepartment = 'TECHNICAL' | 'CONTENT' | 'LOGISTICS';

export interface JobLevelSetting {
  id?: string;
  department?: JobLevelDepartment;
  code: string;
  name: string;
  description?: string;
  defaultPay: number;
  color?: string;
  icon?: string;
  isActive: boolean;
  sortOrder?: number;
}

export interface Device {
  id: string;
  code: string;
  name: string;
  type?: string;
  category: string;
  categoryId?: string;
  ownership: 'PERSONAL' | 'UTH_MEDIA';
  ownerId?: string;
  ownerName?: string;
  owner?: User;
  condition?: string;
  status: 'AVAILABLE' | 'IN_USE' | 'MAINTENANCE' | 'RETIRED';
  specs?: string;
  notes?: string;
  isActive?: boolean;
  assignments?: DeviceAssignment[];
}

export interface DeviceMaintenanceLog {
  id: string;
  deviceId: string;
  reportedBy?: string;
  responsibleUserId?: string;
  issueDescription: string;
  repairCost: number;
  repairVendor?: string;
  status: 'IN_PROGRESS' | 'FIXED' | 'CANT_FIX';
  sentDate?: string;
  returnedDate?: string;
  notes?: string;
  isActive: boolean;
  createdAt: string;
  device?: Device | null;
  reporter?: User;
  responsibleUser?: User;
}

export interface NotificationItem {
  id: string;
  userId: string;
  title: string;
  content: string;
  type: 'JOB_ASSIGNED' | 'SALARY' | 'DEVICE_ALERT' | 'SYSTEM';
  isRead: boolean;
  actionUrl?: string;
  isActive: boolean;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  action: string;
  actionLabel?: string;
  actionCategory?: 'PAYROLL' | 'DEVICE' | 'JOB' | 'PERSONNEL';
  entity: string;
  entityLabel?: string;
  entityId?: string;
  resource?: string;
  resourceId?: string;
  userId?: string;
  userName?: string;
  userRole?: UserRole;
  summary?: string;
  details?: string;
  isActive?: boolean;
  createdAt: string;
}

export type FeedbackCategory = 'BUG' | 'SUGGESTION' | 'FEATURE';
export type FeedbackStatus = 'RECEIVED' | 'RESOLVED';

export interface UserFeedback {
  id: string;
  userId: string;
  category: FeedbackCategory;
  title: string;
  content: string;
  imageUrls: string[];
  status: FeedbackStatus;
  resolvedBy?: string | null;
  resolvedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  user?: Pick<User, 'id' | 'name' | 'email' | 'role' | 'avatarUrl' | 'department'>;
  resolver?: Pick<User, 'id' | 'name' | 'role'>;
}

export type AnnouncementCategory = 'GENERAL' | 'APP_UPDATE';
export type AnnouncementTargetScope = 'ALL' | 'DEPARTMENTS';
export type AnnouncementStatus = 'ACTIVE' | 'SCHEDULED' | 'EXPIRED' | 'INACTIVE';

export interface SystemAnnouncement {
  id: string;
  title: string;
  content: string;
  category: AnnouncementCategory;
  appVersion?: string | null;
  targetScope: AnnouncementTargetScope;
  targetDepartments: string[];
  publishAt: string;
  expiresAt?: string | null;
  isActive: boolean;
  createdBy?: string | null;
  createdByName?: string | null;
  createdAt: string;
  updatedAt: string;
  isRead?: boolean;
  readCount?: number;
}
