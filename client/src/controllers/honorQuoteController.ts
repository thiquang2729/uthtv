import { jobController } from './jobController';
import {
  honorQuoteRepository,
  type HonorSpecCode,
  type MonthlyTopQuote,
} from '../models/repositories/honorQuoteRepository';
import type { User } from '../models/entities';
import { AppError } from '../core/errors';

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

const SPEC_META: Record<HonorSpecCode, { label: string; honorTitle: string }> = {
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

function normalizeRoleToHonorSpec(role?: string): HonorSpecCode | 'OTHER' {
  if (!role) return 'OTHER';
  const upper = role.trim().toUpperCase();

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

    const usersMap = new Map<string, User>();
    users.forEach((u) => usersMap.set(u.id, u));

    const quoteBySpec = new Map<HonorSpecCode, MonthlyTopQuote>();
    savedQuotes.forEach((q) => {
      quoteBySpec.set(q.specCode, q);
    });

    const specOrder: HonorSpecCode[] = ['TECHNICAL', 'CONTENT', 'LOGISTICS'];
    const honors: MonthlyTopHonorItem[] = [];

    for (const specCode of specOrder) {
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

      prevJobs.forEach((job) => {
        (job.assignments || []).forEach((a) => {
          if (!a || !a.userId || a.isActive === false) return;
          const primary = normalizeRoleToHonorSpec(a.role);
          const resolvedSpec =
            primary !== 'OTHER' ? primary : normalizeRoleToHonorSpec(a.roleTitle);
          if (resolvedSpec !== specCode) return;

          const u = a.user || usersMap.get(a.userId);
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

          if (a.status === 'APPROVED') {
            entry.completedJobs += 1;
          }
          if (a.status !== 'REJECTED') {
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
        specLabel: SPEC_META[specCode].label,
        honorTitle: SPEC_META[specCode].honorTitle,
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
