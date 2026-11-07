export interface User {
  id: string;
  name: string;
  email: string;
  role: 'ADMIN' | 'TEAM_LEAD' | 'EMPLOYEE';
  department: string;
  phone?: string;
  avatarUrl?: string;
  bankNumber?: string;
  bankName?: string;
  bankHolder?: string;
  bankQRCode?: string;
  baseSalary: number;
  active: boolean;
}

export interface SalaryPeriod {
  id: string;
  month: number;
  year: number;
  title: string;
  status: 'DRAFT' | 'IN_REVIEW' | 'APPROVED' | 'PAID';
  isLocked: boolean;
  approvedAt?: string;
  approvedBy?: string;
  notes?: string;
}

export interface MatrixRow {
  userId: string;
  name: string;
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
  payoutSource: string;
  delegateNote?: string;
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
}

export interface MatrixResponse {
  period: SalaryPeriod;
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
      userId: string;
      dailyPay: number;
      roleTitle?: string;
      role?: string;
      status: string;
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
  user?: User;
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
  handoverNote?: string;
  returnNote?: string;
  device?: Device;
  operator?: User;
  job?: Job;
}

export interface Job {
  id: string;
  campaignId?: string;
  date: string;
  title: string;
  location?: string;
  shiftTime?: string;
  description?: string;
  status: string;
  campaign?: { id: string; name: string };
  assignments: JobAssignment[];
  deviceAssignments: DeviceAssignment[];
}

export interface Device {
  id: string;
  code: string;
  name: string;
  category: string;
  ownership: 'PERSONAL' | 'UTH_MEDIA';
  ownerId?: string;
  ownerName?: string;
  owner?: User;
  status: 'AVAILABLE' | 'IN_USE' | 'MAINTENANCE' | 'RETIRED';
  specs?: string;
  notes?: string;
  assignments?: DeviceAssignment[];
}

export interface AuditLog {
  id: string;
  action: string;
  entity: string;
  entityId?: string;
  userId?: string;
  userName?: string;
  details?: string;
  createdAt: string;
}
