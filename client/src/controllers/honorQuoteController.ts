import { jobController } from './jobController';
import {
  honorQuoteRepository,
  type HonorSpecCode,
  type MonthlyTopQuote,
} from '../models/repositories/honorQuoteRepository';
import type { Job, JobAssignment, User } from '../models/entities';
import { AppError } from '../core/errors';
import { isAssignmentCompleted } from '../core/assignmentLock';

export type { HonorSpecCode, MonthlyTopQuote };

export interface MonthlyTopHonorItem {
  specCode: HonorSpecCode;
  specLabel: string;
  honorTitle: string;
  userId: string;
  name: string;
  avatarUrl?: string;
  department?: string;
  completedJobs: number;
  totalJobs: number;
  completionRate: number;
  quote: string | null;
  quoteSubmittedAt?: string;
}

export interface MonthlyTopHonorsPayload {
  month: number;
  year: number;
  honors: MonthlyTopHonorItem[];
}

export const HONOR_SPEC_ORDER: readonly HonorSpecCode[] = [
  'TECHNICAL',
  'CONTENT',
  'LOGISTICS',
] as const;

export const HONOR_SPEC_META: Record<HonorSpecCode, { label: string; honorTitle: string }> = {
  TECHNICAL: {
    label: 'Ban Kỹ Thuật',
    honorTitle: 'Thủ Lĩnh Kỹ Thuật & Đồ Họa',
  },
  CONTENT: {
    label: 'Ban Biên Tập',
    honorTitle: 'Bậc Thầy Biên Tập & MC',
  },
  LOGISTICS: {
    label: 'Ban Hậu Cần',
    honorTitle: 'Trụ Cột Hậu Cần Vững Vàng',
  },
};

export function normalizeRoleToHonorSpec(role?: string | null): HonorSpecCode | 'OTHER' {
  if (!role) return 'OTHER';
  const upper = role.trim().toUpperCase();
  if (!upper || upper === 'ALL') return 'OTHER';

  if (
    upper === 'CONTENT' ||
    upper === 'MC' ||
    upper.includes('MC') ||
    upper.includes('BIÊN TẬP') ||
    upper.includes('BIEN TAP') ||
    upper.includes('NỘI DUNG') ||
    upper.includes('NOI DUNG') ||
    upper.includes('KỊCH BẢN') ||
    upper.includes('KICH BAN') ||
    upper.includes('DẪN') ||
    upper.includes('DAN') ||
    upper.includes('HOST')
  ) {
    return 'CONTENT';
  }

  if (
    upper === 'TECHNICAL' ||
    upper === 'DESIGN' ||
    upper.includes('QUAY') ||
    upper.includes('DỰNG') ||
    upper.includes('QUAY DUNG') ||
    upper.includes('DUNG CLIP') ||
    upper.includes('DUNG VIDEO') ||
    upper.includes('DUNG PHIM') ||
    upper.includes('KỸ THUẬT') ||
    upper.includes('KY THUAT') ||
    upper.includes('CAMERA') ||
    upper.includes('THIẾT KẾ') ||
    upper.includes('THIET KE') ||
    upper.includes('ĐỒ HỌA') ||
    upper.includes('DO HOA') ||
    upper.includes('POSTER') ||
    upper.includes('BANNER')
  ) {
    return 'TECHNICAL';
  }

  if (
    upper === 'LOGISTICS' ||
    upper.includes('HẬU CẦN') ||
    upper.includes('HAU CAN') ||
    upper.includes('SẢN XUẤT') ||
    upper.includes('SAN XUAT') ||
    upper.includes('ĐẠO CỤ') ||
    upper.includes('DAO CU')
  ) {
    return 'LOGISTICS';
  }

  return 'OTHER';
}

/**
 * Xác định phân công thuộc ban chuyên môn nào để vinh danh Top 1:
 * 1) Ưu tiên Ban phụ trách cụ thể của Job (TECHNICAL / CONTENT / LOGISTICS).
 * 2) Nếu Job là Toàn Đội (ALL) hoặc chưa gắn ban cụ thể: đọc lần lượt role -> roleTitle -> ban chính của nhân sự.
 */
export function resolveAssignmentHonorSpec(params: {
  jobDepartment?: string | null;
  role?: string | null;
  roleTitle?: string | null;
  userDepartment?: string | null;
}): HonorSpecCode | 'OTHER' {
  const jobDeptUpper = String(params.jobDepartment || '').trim().toUpperCase();
  if (
    jobDeptUpper === 'TECHNICAL' ||
    jobDeptUpper === 'CONTENT' ||
    jobDeptUpper === 'LOGISTICS'
  ) {
    return jobDeptUpper;
  }

  const fromRole = normalizeRoleToHonorSpec(params.role);
  if (fromRole !== 'OTHER') return fromRole;

  const fromTitle = normalizeRoleToHonorSpec(params.roleTitle);
  if (fromTitle !== 'OTHER') return fromTitle;

  const firstUserDept = String(params.userDepartment || '').split(',')[0];
  return normalizeRoleToHonorSpec(firstUserDept);
}

/**
 * Kiểm tra phân công có được tính là "Job đã hoàn thành" hay không.
 */
export function isHonorAssignmentCompleted(
  assignment: Pick<JobAssignment, 'status' | 'completedAt'>,
  jobStatus?: string | null
): boolean {
  const assignStatus = String(assignment.status || '').toUpperCase();
  if (assignStatus === 'REJECTED') return false;
  if (isAssignmentCompleted(assignment)) return true;
  return String(jobStatus || '').toUpperCase() === 'COMPLETED';
}

export function computeMonthlyTopHonors(params: {
  jobs: Job[];
  users?: User[];
  savedQuotes?: MonthlyTopQuote[];
}): MonthlyTopHonorItem[] {
  const usersMap = new Map<string, User>();
  (params.users || []).forEach((u) => usersMap.set(u.id, u));

  const quoteBySpec = new Map<HonorSpecCode, MonthlyTopQuote>();
  (params.savedQuotes || []).forEach((q) => {
    quoteBySpec.set(q.specCode, q);
  });

  const honors: MonthlyTopHonorItem[] = [];

  for (const specCode of HONOR_SPEC_ORDER) {
    const statsMap = new Map<
      string,
      {
        userId: string;
        name: string;
        avatarUrl?: string;
        department?: string;
        completedJobs: number;
        totalJobs: number;
      }
    >();

    (params.jobs || []).forEach((job) => {
      if (job.isActive === false) return;
      (job.assignments || []).forEach((a) => {
        if (!a || !a.userId || a.isActive === false) return;
        const u = a.user || usersMap.get(a.userId);
        const resolvedSpec = resolveAssignmentHonorSpec({
          jobDepartment: job.department,
          role: a.role,
          roleTitle: a.roleTitle,
          userDepartment: u?.department,
        });
        if (resolvedSpec !== specCode) return;

        let entry = statsMap.get(a.userId);
        if (!entry) {
          entry = {
            userId: a.userId,
            name: u?.name || 'Thành viên',
            avatarUrl: u?.avatarUrl,
            department: u?.department,
            completedJobs: 0,
            totalJobs: 0,
          };
          statsMap.set(a.userId, entry);
        }

        if (isHonorAssignmentCompleted(a, job.status)) {
          entry.completedJobs += 1;
        }
        if (String(a.status || '').toUpperCase() !== 'REJECTED') {
          entry.totalJobs += 1;
        }
      });
    });

    const ranked = Array.from(statsMap.values())
      .filter((r) => r.completedJobs > 0)
      .sort((a, b) => {
        if (b.completedJobs !== a.completedJobs) {
          return b.completedJobs - a.completedJobs;
        }
        const rateA = a.totalJobs > 0 ? a.completedJobs / a.totalJobs : 0;
        const rateB = b.totalJobs > 0 ? b.completedJobs / b.totalJobs : 0;
        if (rateB !== rateA) return rateB - rateA;
        return a.name.localeCompare(b.name, 'vi');
      });

    if (ranked.length === 0) continue;

    const winner = ranked[0];
    const completionRate =
      winner.totalJobs > 0
        ? Math.round((winner.completedJobs / winner.totalJobs) * 100)
        : 0;
    const rawQuote = quoteBySpec.get(specCode);
    const savedQuote = rawQuote && rawQuote.userId === winner.userId ? rawQuote : undefined;

    honors.push({
      specCode,
      specLabel: HONOR_SPEC_META[specCode].label,
      honorTitle: HONOR_SPEC_META[specCode].honorTitle,
      userId: winner.userId,
      name: winner.name,
      avatarUrl: winner.avatarUrl,
      department: winner.department,
      completedJobs: winner.completedJobs,
      totalJobs: winner.totalJobs,
      completionRate,
      quote: savedQuote?.quote || null,
      quoteSubmittedAt: savedQuote?.createdAt,
    });
  }

  return honors;
}

export function getPreviousMonthPeriod(refDate: Date = new Date()): {
  month: number;
  year: number;
} {
  const curMonth = refDate.getMonth() + 1;
  const curYear = refDate.getFullYear();
  if (curMonth <= 1) {
    return { month: 12, year: curYear - 1 };
  }
  return { month: curMonth - 1, year: curYear };
}

export const honorQuoteController = {
  getPreviousMonthTopHonors: async (
    users: User[] = [],
    refDate: Date = new Date()
  ): Promise<MonthlyTopHonorsPayload> => {
    const { month, year } = getPreviousMonthPeriod(refDate);

    const [prevJobs, savedQuotes] = await Promise.all([
      jobController.getJobs({ month, year }).catch(() => []),
      honorQuoteRepository.findByPeriod(month, year).catch(() => []),
    ]);

    const honors = computeMonthlyTopHonors({
      jobs: prevJobs,
      users,
      savedQuotes,
    });

    return { month, year, honors };
  },

  submitTopHonorQuote: async (params: {
    month: number;
    year: number;
    specCode: HonorSpecCode;
    userId: string;
    quote: string;
  }): Promise<MonthlyTopQuote> => {
    const cleanQuote = (params.quote || '').trim();
    if (!cleanQuote) {
      throw new AppError('Vui lòng nhập câu nói của bạn trước khi lưu!', 'EMPTY_QUOTE', 400);
    }
    if (cleanQuote.length > 200) {
      throw new AppError('Câu nói tối đa 200 ký tự!', 'QUOTE_TOO_LONG', 400);
    }

    return honorQuoteRepository.insertOnce({
      month: params.month,
      year: params.year,
      specCode: params.specCode,
      userId: params.userId,
      quote: cleanQuote,
    });
  },
};
