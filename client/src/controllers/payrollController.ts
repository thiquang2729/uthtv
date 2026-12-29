import dayjs from 'dayjs';
import { userRepository } from '../models/repositories/userRepository';
import { jobRepository } from '../models/repositories/jobRepository';
import { payrollRepository } from '../models/repositories/payrollRepository';
import { evaluateAssignmentCompletionReadiness } from './jobController';
import { AppError } from '../core/errors';
import type { MatrixResponse, MatrixRow, SalaryPeriod, PayoutRouting } from '../models/entities';

const DEPT_LABELS: Record<string, string> = {
  TECHNICAL: 'Kỹ thuật / Quay dựng',
  CONTENT: 'Biên tập / Content',
  MC: 'Dẫn chương trình (MC)',
  DESIGN: 'Thiết kế ấn phẩm',
  LOGISTICS: 'Hậu cần / Sản xuất',
  MANAGEMENT: 'Ban Quản Lý',
};

const formatDeptLabel = (dept?: string): string => {
  if (!dept) return '';
  return dept
    .split(',')
    .map((d) => d.trim())
    .filter(Boolean)
    .map((code) => DEPT_LABELS[code.toUpperCase()] || code)
    .join(', ');
};

const ROLE_LABELS: Record<string, string> = {
  ADMIN: 'Ban Quản Lý (Admin)',
  EMPLOYEE: 'Thành viên / CTV',
  SUPER_ADMIN: 'Thống trị',
};

const formatLocalDate = (d: Date = new Date()): string => {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const resolveRealPeriodId = async (periodId: string): Promise<string> => {
  const virtualMatch = /^(\d{4})-(\d{2})$/.exec(periodId || '');
  if (!virtualMatch) return periodId;
  const year = Number(virtualMatch[1]);
  const month = Number(virtualMatch[2]);
  const existing = await payrollRepository.findPeriodByMonthYear(month, year);
  if (existing) return existing.id;
  try {
    const created = await payrollRepository.insertPeriod(
      month,
      year,
      `Kỳ Lương Tháng ${String(month).padStart(2, '0')}/${year}`
    );
    return created.id;
  } catch (err: any) {
    const retried = await payrollRepository.findPeriodByMonthYear(month, year).catch(() => null);
    if (retried) return retried.id;
    throw err;
  }
};

const isClosed = (period?: SalaryPeriod | null) =>
  Boolean(period?.isLocked || period?.status === 'APPROVED' || period?.status === 'PAID');

async function loadMatrixInputs(period: SalaryPeriod | null, month: number, year: number) {
  if (period && isClosed(period)) return payrollRepository.findSnapshot(period.id);
  const [users, jobs, periodSalaries, directPayouts, payoutRoutings] = await Promise.all([
    userRepository.findAllIncludingInactive?.() ?? userRepository.findAllActive(),
    jobRepository.findJobs({ month, year }),
    period ? payrollRepository.findPeriodUserSalaries(period.id) : [],
    period ? payrollRepository.findDirectPayouts(period.id) : [],
    period ? payrollRepository.findPayoutRoutings(period.id) : [],
  ]);
  return { users, jobs, periodSalaries, directPayouts, payoutRoutings };
}

const ensurePeriodUnlocked = async (periodId: string): Promise<void> => {
  if (typeof payrollRepository.findPeriodById !== 'function') return;
  const period = await payrollRepository.findPeriodById(periodId).catch(() => null);
  if (period && (period.isLocked || period.status === 'APPROVED' || period.status === 'PAID')) {
    throw new AppError(
      'Kỳ lương này đã được chốt/khóa, không thể chỉnh sửa số liệu!',
      'SALARY_PERIOD_LOCKED',
      403
    );
  }
};

export const payrollController = {
  isPeriodLocked: async (month: number, year: number): Promise<boolean> => {
    if (typeof payrollRepository.isPeriodLockedRpc === 'function') {
      return payrollRepository.isPeriodLockedRpc(month, year);
    }
    const period = await payrollRepository.findPeriodByMonthYear(month, year).catch(() => null);
    return Boolean(period && (period.isLocked || period.status === 'APPROVED' || period.status === 'PAID'));
  },

  getMatrix: async (month: number, year: number): Promise<MatrixResponse> => {
    let period = await payrollRepository.findPeriodByMonthYear(month, year);
    if (!period) {
      try {
        period = await payrollRepository.insertPeriod(
          month,
          year,
          `Kỳ Lương Tháng ${String(month).padStart(2, '0')}/${year}`
        );
      } catch (err: any) {
        const errCode = String(err?.code || '');
        const errMsg = String(err?.message || '').toLowerCase();
        const isDuplicateRace =
          errCode === '23505' || errMsg.includes('duplicate key') || errMsg.includes('unique');
        const isRlsDenied =
          errCode === '42501' ||
          errMsg.includes('row-level security') ||
          errMsg.includes('permission denied');

        if (isDuplicateRace) {
          period = await payrollRepository.findPeriodByMonthYear(month, year);
        } else if (isRlsDenied) {
          period = null;
        } else {
          throw err;
        }
      }
    }

    const { users, jobs, periodSalaries, directPayouts, payoutRoutings } =
      await loadMatrixInputs(period, month, year);

    const lastDay = new Date(year, month, 0).getDate();

    // Pre-index theo userId trong 1 lượt duyệt duy nhất — O(U + J*(A+D)) thay vì O(U*J*A*D)
    const historicalUserIds = new Set<string>();
    const assignmentsByUserId = new Map<string, any[]>();
    const matrixJobs: NonNullable<MatrixResponse['jobs']> = [];

    for (const j of jobs) {
      const jobDevs = j.deviceAssignments || [];
      const personalDeviceOperators = new Set<string>();
      const devsByOperator = new Map<string, typeof jobDevs>();

      for (const da of jobDevs) {
        if (da.isActive === false) continue;
        if (da.ownershipType === 'PERSONAL' || da.device?.ownership === 'PERSONAL') {
          personalDeviceOperators.add(da.operatorId);
        }
        let opDevs = devsByOperator.get(da.operatorId);
        if (!opDevs) {
          opDevs = [];
          devsByOperator.set(da.operatorId, opDevs);
        }
        opDevs.push(da);
      }

      const activeJobAssignments: NonNullable<MatrixResponse['jobs']>[number]['assignments'] = [];

      for (const a of j.assignments || []) {
        if (
          a.status === 'REJECTED' ||
          (a as any).isActive === false ||
          (a as any).is_active === false
        ) {
          continue;
        }

        if (a.status === 'APPROVED') {
          historicalUserIds.add(a.userId);
        }

        const opDevs = devsByOperator.get(a.userId) || [];
        const readiness = evaluateAssignmentCompletionReadiness(a, opDevs);
        const hasPersonalDevice = personalDeviceOperators.has(a.userId);

        const enriched = {
          ...a,
          jobId: j.id,
          jobTitle: j.title,
          jobDate: j.date,
          jobLocation: j.location,
          jobShiftTime: j.shiftTime,
          jobDriveUrl: j.driveFolderUrl,
          hasPersonalDevice,
          canComplete: readiness.canComplete,
          missingReasons: readiness.missingReasons,
        };

        let bucket = assignmentsByUserId.get(a.userId);
        if (!bucket) {
          bucket = [];
          assignmentsByUserId.set(a.userId, bucket);
        }
        bucket.push(enriched);

        activeJobAssignments.push({
          id: a.id,
          assignmentId: a.id,
          userId: a.userId,
          dailyPay: Number(a.dailyPay) || 0,
          roleTitle: a.roleTitle,
          role: a.role,
          status: a.status,
          hasPersonalDevice,
          checkInAt: a.checkInAt,
          checkInLocation: a.checkInLocation,
          checkInProofUrl: a.checkInProofUrl,
          checkOutAt: a.checkOutAt,
          checkOutLocation: a.checkOutLocation,
          checkOutProofUrl: a.checkOutProofUrl,
          completedAt: a.completedAt,
          isSuperAdminOverride: a.isSuperAdminOverride,
        } as any);
      }

      matrixJobs.push({
        id: j.id,
        title: j.title,
        date: j.date,
        shiftTime: j.shiftTime,
        location: j.location,
        assignments: activeJobAssignments,
      });
    }

    const periodSalaryByUserId = new Map<string, any>();
    for (const ps of periodSalaries as any[]) {
      if (ps.user_id) {
        historicalUserIds.add(ps.user_id);
        periodSalaryByUserId.set(ps.user_id, ps);
      }
    }

    const directPayoutsByUserId = new Map<string, any[]>();
    for (const dp of directPayouts as any[]) {
      if (dp.user_id) {
        historicalUserIds.add(dp.user_id);
        let list = directPayoutsByUserId.get(dp.user_id);
        if (!list) {
          list = [];
          directPayoutsByUserId.set(dp.user_id, list);
        }
        list.push(dp);
      }
    }

    // Giữ lại cả nhân sự đã khóa nếu họ có phát sinh công/lương/thưởng trong kỳ lịch sử này
    const payrollUsers = users.filter(
      (u) => u.role !== 'SUPER_ADMIN' && (u.isActive !== false || historicalUserIds.has(u.id))
    );

    const rows = payrollUsers.map((user) => {
      const userAssignments = assignmentsByUserId.get(user.id) || [];

      let totalVariablePay = 0;
      const dailyData: Record<number, { amount: number; jobs: any[] }> = {};
      for (const assignment of userAssignments) {
        const pay = Number(assignment.dailyPay) || 0;
        const dateParts = String(assignment.jobDate || '').slice(0, 10).split('-');
        const day =
          dateParts.length === 3 ? Number(dateParts[2]) : new Date(assignment.jobDate).getDate();

        let cell = dailyData[day];
        if (!cell) {
          cell = { amount: 0, jobs: [] };
          dailyData[day] = cell;
        }

        if (assignment.status === 'APPROVED') {
          totalVariablePay += pay;
          cell.amount += pay;
        }

        cell.jobs.push({
          assignmentId: assignment.id,
          jobId: assignment.jobId,
          jobTitle: assignment.jobTitle,
          jobDate: assignment.jobDate,
          location: assignment.jobLocation || null,
          shiftTime: assignment.jobShiftTime || null,
          driveUrl: assignment.jobDriveUrl || null,
          dailyPay: pay,
          role: assignment.role,
          roleTitle: assignment.roleTitle,
          status: assignment.status,
          checkInAt: assignment.checkInAt,
          checkInLocation: assignment.checkInLocation,
          checkInProofUrl: assignment.checkInProofUrl,
          checkOutAt: assignment.checkOutAt,
          checkOutLocation: assignment.checkOutLocation,
          checkOutProofUrl: assignment.checkOutProofUrl,
          completedAt: assignment.completedAt,
          isSuperAdminOverride: assignment.isSuperAdminOverride,
          hasPersonalDevice: assignment.hasPersonalDevice,
          canComplete: assignment.canComplete,
          missingReasons: assignment.missingReasons,
        });
      }

      const periodSalary = periodSalaryByUserId.get(user.id);
      const defaultBase = user.role === 'ADMIN' ? 8000000 : 0;
      const baseSal =
        user.baseSalary !== undefined && user.baseSalary !== null
          ? Number(user.baseSalary)
          : defaultBase;
      const fixedSalary = Number(periodSalary?.fixed_salary ?? baseSal) || 0;

      const userDirectPayouts = directPayoutsByUserId.get(user.id) || [];
      let totalDirectPayout = 0;
      const mappedDirectPayouts = userDirectPayouts.map((dp: any) => {
        const amt = Number(dp.amount) || 0;
        totalDirectPayout += amt;
        return {
          id: dp.id,
          amount: amt,
          reason: dp.reason,
          date: dp.date,
        };
      });

      const totalSalary = fixedSalary + totalVariablePay + totalDirectPayout;

      let totalWorkDays = 0;
      for (const dayKey in dailyData) {
        if (dailyData[dayKey].jobs.some((j) => j.status === 'APPROVED')) {
          totalWorkDays++;
        }
      }

      return {
        userId: user.id,
        userName: user.name,
        name: user.name,
        userRole: user.role,
        role: user.role,
        department: user.department,
        bankNumber: user.bankNumber,
        bankName: user.bankName,
        bankHolder: user.bankHolder,
        fixedSalary,
        dailyData,
        totalWorkDays,
        totalVariablePay,
        directPayouts: mappedDirectPayouts,
        totalDirectPayout,
        totalSalary,
        totalIncome: totalSalary,
        payoutSource: periodSalary?.payout_source || 'Tâm chuyển',
        delegateNote: periodSalary?.delegate_note,
        jobsCount: userAssignments.length,
      };
    });

    const summary = {
      totalFixedSalary: rows.reduce((sum, r) => sum + r.fixedSalary, 0),
      totalVariableSalary: rows.reduce((sum, r) => sum + r.totalVariablePay, 0),
      totalDirectSalary: rows.reduce((sum, r) => sum + r.totalDirectPayout, 0),
      grandTotal: rows.reduce((sum, r) => sum + r.totalSalary, 0),
      totalMembers: rows.length,
      totalActiveJobs: jobs.length,
    };

    const daysInMonth = lastDay;
    const days = Array.from({ length: daysInMonth }, (_, i) => i + 1);

    const safePeriod: SalaryPeriod = period ? { ...period, isLocked: isClosed(period) } : {
      id: `${year}-${String(month).padStart(2, '0')}`,
      month,
      year,
      title: `Kỳ Lương Tháng ${String(month).padStart(2, '0')}/${year}`,
      status: 'DRAFT',
      isLocked: false,
      isActive: true,
    };

    return {
      month,
      year,
      period: safePeriod,
      daysInMonth,
      days,
      rows,
      summary,
      payoutRoutings,
      jobs: matrixJobs,
    };
  },

  /**
   * Tải dữ liệu lương cá nhân nhẹ cho 1 nhân sự (Cổng Cá Nhân) mà không cần tải toàn bộ ma trận 500+ người.
   */
  getPersonalPayrollSummary: async (
    userId: string,
    month: number,
    year: number
  ): Promise<{
    period: SalaryPeriod | null;
    isLocked: boolean;
    fixedSalary: number | null;
    closedVariablePay?: number;
    closedJobCount?: number;
    payoutSource?: string;
    delegateNote?: string;
    directPayouts: Array<{ id: string; amount: number; reason: string; date: string }>;
    totalDirectPayout: number;
  }> => {
    const period = await payrollRepository.findPeriodByMonthYear(month, year);
    const isLocked = isClosed(period);

    if (!period?.id) {
      return {
        period: null,
        isLocked,
        fixedSalary: null,
        directPayouts: [],
        totalDirectPayout: 0,
      };
    }

    const snapshot = isLocked ? await payrollRepository.findSnapshot(period.id, userId) : null;
    const [userSal, userDirects] = snapshot
      ? [snapshot.periodSalaries.find((s: any) => s.user_id === userId), snapshot.directPayouts]
      : await Promise.all([
          payrollRepository.findPeriodUserSalaryForUser(period.id, userId),
          payrollRepository.findDirectPayoutsForUser(period.id, userId),
        ]);
    const approved = snapshot?.jobs.flatMap(job =>
      job.assignments.filter(a => a.userId === userId && a.status === 'APPROVED')
    );

    const mappedDirects = (userDirects || []).map((dp: any) => ({
      id: dp.id,
      amount: Number(dp.amount) || 0,
      reason: dp.reason || '',
      date: dp.date || '',
    }));

    return {
      period,
      isLocked,
      closedVariablePay: approved?.reduce((sum, a) => sum + a.dailyPay, 0),
      closedJobCount: approved?.length,
      fixedSalary:
        userSal?.fixed_salary !== undefined && userSal?.fixed_salary !== null
          ? Number(userSal.fixed_salary)
          : isLocked ? 0 : null,
      payoutSource: userSal?.payout_source,
      delegateNote: userSal?.delegate_note,
      directPayouts: mappedDirects,
      totalDirectPayout: mappedDirects.reduce((sum, dp) => sum + dp.amount, 0),
    };
  },

  getPeriods: async (): Promise<SalaryPeriod[]> => {
    return payrollRepository.findPeriods();
  },

  createPeriod: async (month: number, year: number, title?: string): Promise<SalaryPeriod> => {
    const periodTitle = title || `Kỳ Lương Tháng ${String(month).padStart(2, '0')}/${year}`;
    return payrollRepository.insertPeriod(month, year, periodTitle);
  },

  approvePeriod: async (id: string, approvedBy?: string): Promise<SalaryPeriod> => {
    const realId = await resolveRealPeriodId(id);
    return payrollRepository.updatePeriodStatus(realId, {
      status: 'APPROVED',
      is_locked: true,
      approved_by: approvedBy || 'Ban Quản Lý',
      approved_at: new Date().toISOString(),
    });
  },

  lockPeriod: async (id: string, isLocked: boolean): Promise<SalaryPeriod> => {
    const realId = await resolveRealPeriodId(id);
    if (!isLocked) {
      return payrollRepository.updatePeriodStatus(realId, {
        status: 'DRAFT',
        is_locked: false,
        approved_by: null,
        approved_at: null,
      });
    }
    return payrollRepository.updatePeriodStatus(realId, {
      status: 'APPROVED',
      is_locked: true,
    });
  },

  reopenPeriod: async (id: string): Promise<SalaryPeriod> => {
    const realId = await resolveRealPeriodId(id);
    return payrollRepository.updatePeriodStatus(realId, {
      status: 'DRAFT',
      is_locked: false,
      approved_by: null,
      approved_at: null,
    });
  },

  updateFixedSalary: async (
    periodId: string,
    userId: string,
    fixedSalary: number,
    payoutSource?: string,
    delegateNote?: string
  ) => {
    const realPeriodId = await resolveRealPeriodId(periodId);
    await ensurePeriodUnlocked(realPeriodId);
    return payrollRepository.upsertPeriodUserSalary({
      period_id: realPeriodId,
      user_id: userId,
      fixed_salary: Math.max(0, Number(fixedSalary) || 0),
      payout_source: payoutSource,
      delegate_note: delegateNote,
    });
  },

  addDirectPayout: async (
    periodId: string,
    userId: string,
    amount: number,
    reason: string,
    date?: string
  ) => {
    const realPeriodId = await resolveRealPeriodId(periodId);
    await ensurePeriodUnlocked(realPeriodId);
    return payrollRepository.insertDirectPayout({
      period_id: realPeriodId,
      user_id: userId,
      amount: Number(amount) || 0,
      reason,
      date: date || formatLocalDate(),
    });
  },

  deleteDirectPayout: async (id: string): Promise<void> => {
    return payrollRepository.deleteDirectPayoutById(id);
  },

  createPayoutRouting: async (
    periodId: string,
    sourceName: string,
    totalAmount: number,
    delegateRecipient: string,
    note?: string
  ): Promise<PayoutRouting> => {
    const realPeriodId = await resolveRealPeriodId(periodId);
    await ensurePeriodUnlocked(realPeriodId);
    return payrollRepository.insertPayoutRouting({
      period_id: realPeriodId,
      source_name: sourceName,
      total_amount: Number(totalAmount) || 0,
      delegate_recipient: delegateRecipient,
      note,
    });
  },

  updatePayoutRouting: async (id: string, updateData: Partial<PayoutRouting>): Promise<PayoutRouting> => {
    const payload: Record<string, any> = {};
    if (updateData.sourceName !== undefined) payload.source_name = updateData.sourceName;
    if (updateData.totalAmount !== undefined) payload.total_amount = updateData.totalAmount;
    if (updateData.delegateRecipient !== undefined) payload.delegate_recipient = updateData.delegateRecipient;
    if (updateData.note !== undefined) payload.note = updateData.note;
    if (updateData.isCompleted !== undefined) payload.is_completed = updateData.isCompleted;

    return payrollRepository.updatePayoutRoutingById(id, payload);
  },

  deletePayoutRouting: async (id: string): Promise<void> => {
    return payrollRepository.deletePayoutRoutingById(id);
  },

  exportExcelUrl: (_month: number, _year: number): string | null => {
    return null;
  },

  exportExcel: async (data: MatrixResponse): Promise<void> => {
    const xlsxMod = await import('xlsx-js-style');
    const XLSXStyle: any = (xlsxMod as any).default || xlsxMod;
    const monthStr = String(data.month).padStart(2, '0');
    const periodLabel = `${monthStr}/${data.year}`;
    const exportTime = new Date().toLocaleString('vi-VN');
    const eligibleRows = data.rows || [];

    const thinBorder = {
      top: { style: 'thin', color: { rgb: 'CBD5E1' } },
      bottom: { style: 'thin', color: { rgb: 'CBD5E1' } },
      left: { style: 'thin', color: { rgb: 'CBD5E1' } },
      right: { style: 'thin', color: { rgb: 'CBD5E1' } },
    };

    const headerStyle = {
      font: { name: 'Arial', sz: 11, bold: true, color: { rgb: 'FFFFFF' } },
      fill: { fgColor: { rgb: '007A73' } },
      alignment: { vertical: 'center', horizontal: 'center', wrapText: true },
      border: thinBorder,
    };

    const buildJobSummaryText = (r: MatrixRow): string => {
      const parts: string[] = [];
      Object.entries(r.dailyData || {})
        .sort(([a], [b]) => Number(a) - Number(b))
        .forEach(([dayNum, cell]) => {
          if (cell && cell.jobs) {
            cell.jobs.forEach((j: any) => {
              if (j.status === 'APPROVED' && j.dailyPay > 0) {
                parts.push(
                  `• ${String(dayNum).padStart(2, '0')}/${monthStr}: ${j.jobTitle} (+${Number(j.dailyPay).toLocaleString('vi-VN')}đ)`
                );
              }
            });
          }
        });
      return parts.join('\n');
    };

    const ws1Data: any[][] = [];

    ws1Data.push([
      {
        v: 'TRƯỜNG ĐẠI HỌC GIAO THÔNG VẬN TẢI TP.HCM (UTH) — TRUNG TÂM TRUYỀN THÔNG UTH-TV MEDIA',
        s: {
          font: { name: 'Arial', sz: 11, bold: true, color: { rgb: '007A73' } },
          alignment: { vertical: 'center', horizontal: 'center' },
        },
      },
      ...Array(14).fill({ v: '' }),
    ]);

    ws1Data.push([
      {
        v: `BẢNG TỔNG HỢP CHẤM CÔNG, LƯƠNG CỨNG & THÙ LAO SỰ KIỆN — KỲ LƯƠNG THÁNG ${periodLabel}`,
        s: {
          font: { name: 'Arial', sz: 14, bold: true, color: { rgb: 'FFFFFF' } },
          fill: { fgColor: { rgb: '007A73' } },
          alignment: { vertical: 'center', horizontal: 'center' },
        },
      },
      ...Array(14).fill({
        v: '',
        s: { fill: { fgColor: { rgb: '007A73' } } },
      }),
    ]);

    const statusText =
      data.period?.status === 'PAID'
        ? 'ĐÃ THANH TOÁN'
        : data.period?.status === 'APPROVED'
        ? 'ĐÃ PHÊ DUYỆT'
        : data.period?.status === 'IN_REVIEW'
        ? 'ĐANG ĐỐI SOÁT'
        : 'CHỜ PHÊ DUYỆT';
    ws1Data.push([
      {
        v: `Trạng thái: ${statusText}   |   Tổng nhân sự: ${eligibleRows.length} người   |   Số sự kiện trong tháng: ${data.summary.totalActiveJobs} Job   |   Tổng ngân sách thực chi: ${data.summary.grandTotal.toLocaleString('vi-VN')} VNĐ   |   Ngày xuất: ${exportTime}`,
        s: {
          font: { name: 'Arial', sz: 10, italic: true, bold: true, color: { rgb: '0F172A' } },
          fill: { fgColor: { rgb: 'F0FDFA' } },
          alignment: { vertical: 'center', horizontal: 'center' },
          border: thinBorder,
        },
      },
      ...Array(14).fill({
        v: '',
        s: { fill: { fgColor: { rgb: 'F0FDFA' } }, border: thinBorder },
      }),
    ]);

    ws1Data.push(Array(15).fill({ v: '' }));

    const headers1 = [
      'STT',
      'Họ và Tên Nhân Sự',
      'Ban Chuyên Môn',
      'Chức Danh / Vai Trò',
      'Ngân Hàng',
      'Số Tài Khoản',
      'Chủ Tài Khoản',
      'Lương Cứng\n(VNĐ)',
      'Số Ngày\nChạy Job',
      'Chi Tiết Các Sự Kiện / Job Đã Tham Gia Trong Tháng',
      '∑ Thù Lao Job\n(VNĐ)',
      'Thưởng / Chi Khác\n(VNĐ)',
      'TỔNG THỰC LĨNH\n(VNĐ)',
      'Nguồn Chi Trả',
      'Ghi Chú Ủy Quyền / Nội Dung Thưởng',
    ];
    ws1Data.push(headers1.map((h) => ({ v: h, s: headerStyle })));

    const ws1RowsMeta: Array<{ hpt: number }> = [
      { hpt: 24 },
      { hpt: 36 },
      { hpt: 26 },
      { hpt: 12 },
      { hpt: 36 },
    ];

    eligibleRows.forEach((r, idx) => {
      const isEven = idx % 2 === 1;
      const rowBg = isEven ? 'F8FAFC' : 'FFFFFF';
      const jobDetails = buildJobSummaryText(r);
      const jobLinesCount = jobDetails ? jobDetails.split('\n').length : 1;

      const bonusNotes = (r.directPayouts || [])
        .map((dp) => `${dp.reason} (+${Number(dp.amount).toLocaleString('vi-VN')}đ)`)
        .join('; ');
      const combinedNote = [r.delegateNote, bonusNotes].filter(Boolean).join(' | ');

      const baseCellStyle = (align: 'left' | 'center' | 'right' = 'left', bold = false, color = '1E293B') => ({
        font: { name: 'Arial', sz: 10, bold, color: { rgb: color } },
        fill: { fgColor: { rgb: rowBg } },
        alignment: { vertical: 'center', horizontal: align, wrapText: true },
        border: thinBorder,
      });

      const currencyCell = (val: number, bold = false, color = '1E293B', bg = rowBg) => ({
        v: val || 0,
        t: 'n',
        z: '#,##0',
        s: {
          font: { name: 'Arial', sz: 10, bold, color: { rgb: color } },
          fill: { fgColor: { rgb: bg } },
          alignment: { vertical: 'center', horizontal: 'right' },
          border: thinBorder,
        },
      });

      ws1Data.push([
        { v: idx + 1, t: 'n', s: baseCellStyle('center', true, '64748B') },
        { v: r.name || '', t: 's', s: baseCellStyle('left', true, '0F172A') },
        { v: formatDeptLabel(r.department), t: 's', s: baseCellStyle('left') },
        { v: ROLE_LABELS[r.role || ''] || r.role || '', t: 's', s: baseCellStyle('center') },
        { v: r.bankName || '—', t: 's', s: baseCellStyle('center', true) },
        { v: r.bankNumber ? String(r.bankNumber) : 'Chưa cập nhật', t: 's', s: baseCellStyle('center', true, '0369A1') },
        { v: r.bankHolder || (r.name || '').toUpperCase(), t: 's', s: baseCellStyle('left') },
        currencyCell(r.fixedSalary, false, '0284C7'),
        { v: r.totalWorkDays || 0, t: 'n', s: baseCellStyle('center', true) },
        { v: jobDetails || '—', t: 's', s: baseCellStyle('left', false, '334155') },
        currencyCell(r.totalVariablePay, true, '059669'),
        currencyCell(r.totalDirectPayout, true, 'D97706'),
        currencyCell(r.totalSalary, true, '006660', 'F0FDFA'),
        { v: r.payoutSource || 'Tâm chuyển', t: 's', s: baseCellStyle('center', true) },
        { v: combinedNote || '', t: 's', s: baseCellStyle('left', false, '475569') },
      ]);

      ws1RowsMeta.push({ hpt: Math.max(28, jobLinesCount * 16 + 10) });
    });

    const totalStyle = (align: 'center' | 'right' = 'right', color = '006660') => ({
      font: { name: 'Arial', sz: 11, bold: true, color: { rgb: color } },
      fill: { fgColor: { rgb: 'CCFBF1' } },
      alignment: { vertical: 'center', horizontal: align },
      border: thinBorder,
    });

    const totalWorkDaysAll = eligibleRows.reduce((s, r) => s + (r.totalWorkDays || 0), 0);

    ws1Data.push([
      {
        v: `TỔNG CỘNG KỲ LƯƠNG THÁNG ${periodLabel}`,
        s: totalStyle('center', '005F5A'),
      },
      ...Array(6).fill({ v: '', s: totalStyle('center') }),
      {
        v: data.summary.totalFixedSalary,
        t: 'n',
        z: '#,##0',
        s: totalStyle('right', '0284C7'),
      },
      {
        v: totalWorkDaysAll,
        t: 'n',
        s: totalStyle('center', '0F172A'),
      },
      { v: '', s: totalStyle('center') },
      {
        v: data.summary.totalVariableSalary,
        t: 'n',
        z: '#,##0',
        s: totalStyle('right', '047857'),
      },
      {
        v: data.summary.totalDirectSalary,
        t: 'n',
        z: '#,##0',
        s: totalStyle('right', 'B45309'),
      },
      {
        v: data.summary.grandTotal,
        t: 'n',
        z: '#,##0',
        s: totalStyle('right', '005F5A'),
      },
      { v: '', s: totalStyle('center') },
      { v: '', s: totalStyle('center') },
    ]);
    ws1RowsMeta.push({ hpt: 34 });

    ws1Data.push(Array(15).fill({ v: '' }));
    ws1RowsMeta.push({ hpt: 16 });

    const signHeaderStyle = {
      font: { name: 'Arial', sz: 10, bold: true, color: { rgb: '1E293B' } },
      alignment: { vertical: 'center', horizontal: 'center' },
    };
    const signRow = Array(15).fill({ v: '' });
    signRow[1] = { v: 'NGƯỜI LẬP BẢNG', s: signHeaderStyle };
    signRow[6] = { v: 'THỦ QUỸ / ĐỐI SOÁT', s: signHeaderStyle };
    signRow[12] = { v: 'BAN QUẢN LÝ UTH-TV PHÊ DUYỆT', s: signHeaderStyle };
    ws1Data.push(signRow);
    ws1RowsMeta.push({ hpt: 24 });

    const ws1 = XLSXStyle.utils.aoa_to_sheet(ws1Data);

    ws1['!merges'] = [
      { s: { r: 0, c: 0 }, e: { r: 0, c: 14 } },
      { s: { r: 1, c: 0 }, e: { r: 1, c: 14 } },
      { s: { r: 2, c: 0 }, e: { r: 2, c: 14 } },
      {
        s: { r: 5 + eligibleRows.length, c: 0 },
        e: { r: 5 + eligibleRows.length, c: 6 },
      },
    ];

    ws1['!cols'] = [
      { wch: 7 },
      { wch: 26 },
      { wch: 23 },
      { wch: 20 },
      { wch: 16 },
      { wch: 20 },
      { wch: 25 },
      { wch: 18 },
      { wch: 13 },
      { wch: 48 },
      { wch: 20 },
      { wch: 20 },
      { wch: 22 },
      { wch: 18 },
      { wch: 34 },
    ];
    ws1['!rows'] = ws1RowsMeta;

    const activeDays = (data.days || []).filter((d) =>
      eligibleRows.some((r) => (r.dailyData?.[d]?.amount || 0) > 0)
    );
    const daysToExport = activeDays.length > 0 ? activeDays : data.days || [];

    const ws2Data: any[][] = [];
    const totalColsSheet2 = 4 + daysToExport.length + 3;

    ws2Data.push([
      {
        v: `MA TRẬN CHẤM CÔNG CHI TIẾT THEO NGÀY — THÁNG ${periodLabel}`,
        s: {
          font: { name: 'Arial', sz: 13, bold: true, color: { rgb: 'FFFFFF' } },
          fill: { fgColor: { rgb: '007A73' } },
          alignment: { vertical: 'center', horizontal: 'center' },
        },
      },
      ...Array(totalColsSheet2 - 1).fill({
        v: '',
        s: { fill: { fgColor: { rgb: '007A73' } } },
      }),
    ]);

    const headers2 = [
      'STT',
      'Họ và Tên Nhân Sự',
      'Bộ Phận',
      'Lương Cứng',
      ...daysToExport.map((d) => `Ngày ${String(d).padStart(2, '0')}/${monthStr}`),
      '∑ Thù Lao Job',
      'Thưởng Khác',
      'Thực Lĩnh',
    ];
    ws2Data.push(headers2.map((h) => ({ v: h, s: headerStyle })));

    const ws2RowsMeta: Array<{ hpt: number }> = [{ hpt: 34 }, { hpt: 32 }];

    eligibleRows.forEach((r, idx) => {
      const rowBg = idx % 2 === 1 ? 'F8FAFC' : 'FFFFFF';
      const cellS = (align: 'left' | 'center' | 'right' = 'center', bold = false) => ({
        font: { name: 'Arial', sz: 10, bold, color: { rgb: '1E293B' } },
        fill: { fgColor: { rgb: rowBg } },
        alignment: { vertical: 'center', horizontal: align },
        border: thinBorder,
      });

      const dayCells = daysToExport.map((d) => {
        const amt = r.dailyData?.[d]?.amount || 0;
        if (amt === 0) {
          return { v: '', t: 's', s: cellS('center') };
        }
        return {
          v: amt,
          t: 'n',
          z: '#,##0',
          s: {
            font: { name: 'Arial', sz: 10, bold: true, color: { rgb: '047857' } },
            fill: { fgColor: { rgb: 'ECFDF5' } },
            alignment: { vertical: 'center', horizontal: 'right' },
            border: thinBorder,
          },
        };
      });

      ws2Data.push([
        { v: idx + 1, t: 'n', s: cellS('center', true) },
        { v: r.name, t: 's', s: cellS('left', true) },
        { v: formatDeptLabel(r.department), t: 's', s: cellS('left') },
        { v: r.fixedSalary || 0, t: 'n', z: '#,##0', s: cellS('right') },
        ...dayCells,
        { v: r.totalVariablePay || 0, t: 'n', z: '#,##0', s: cellS('right', true) },
        { v: r.totalDirectPayout || 0, t: 'n', z: '#,##0', s: cellS('right', true) },
        {
          v: r.totalSalary || 0,
          t: 'n',
          z: '#,##0',
          s: {
            font: { name: 'Arial', sz: 10, bold: true, color: { rgb: '006660' } },
            fill: { fgColor: { rgb: 'F0FDFA' } },
            alignment: { vertical: 'center', horizontal: 'right' },
            border: thinBorder,
          },
        },
      ]);
      ws2RowsMeta.push({ hpt: 26 });
    });

    const ws2 = XLSXStyle.utils.aoa_to_sheet(ws2Data);
    ws2['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: totalColsSheet2 - 1 } }];
    ws2['!cols'] = [
      { wch: 6 },
      { wch: 25 },
      { wch: 20 },
      { wch: 16 },
      ...daysToExport.map(() => ({ wch: 15 })),
      { wch: 18 },
      { wch: 16 },
      { wch: 20 },
    ];
    ws2['!rows'] = ws2RowsMeta;

    const wb = XLSXStyle.utils.book_new();

    // Sheet 1: Bảng Lương Chuẩn PDF (Theo mẫu PDF sự kiện UTH-TV)
    const sortedJobs = [...(data.jobs || [])].sort((a, b) => (a.date || '').localeCompare(b.date || ''));
    if (sortedJobs.length > 0) {
      const wsPdfData: any[][] = [];
      const totalPdfCols = 3 + sortedJobs.length + 3;

      wsPdfData.push([
        {
          v: `BẢNG LƯƠNG THÁNG ${periodLabel}`,
          s: {
            font: { name: 'Arial', sz: 14, bold: true, color: { rgb: 'FFFFFF' } },
            fill: { fgColor: { rgb: '007A73' } },
            alignment: { vertical: 'center', horizontal: 'center' },
          },
        },
        ...Array(totalPdfCols - 1).fill({
          v: '',
          s: { fill: { fgColor: { rgb: '007A73' } } },
        }),
      ]);

      const subHeaderStyle = {
        font: { name: 'Arial', sz: 10, italic: true, bold: true, color: { rgb: '0F172A' } },
        fill: { fgColor: { rgb: 'F0FDFA' } },
        alignment: { vertical: 'center', horizontal: 'left' },
        border: thinBorder,
      };

      wsPdfData.push([
        {
          v: `Tổng số chính: ${data.summary.totalFixedSalary.toLocaleString('vi-VN')} đ   |   Tổng số phát sinh: ${(data.summary.totalVariableSalary + data.summary.totalDirectSalary).toLocaleString('vi-VN')} đ   |   Tổng lương: ${data.summary.grandTotal.toLocaleString('vi-VN')} đ`,
          s: subHeaderStyle,
        },
        ...Array(totalPdfCols - 1).fill({
          v: '',
          s: subHeaderStyle,
        }),
      ]);

      // Row 1 Header: Date labels
      const pdfHeaderRow1 = [
        'STT',
        'Họ và tên',
        'Lương cứng',
        ...sortedJobs.map((j) => {
          const d = j.date ? dayjs(j.date).format('DD/MM/YYYY') : '';
          return d || 'Sự kiện';
        }),
        'PHÁT SINH',
        'TỔNG',
        'NOTE',
      ];
      wsPdfData.push(pdfHeaderRow1.map((h) => ({ v: h, s: headerStyle })));

      // Row 2 Header: Job Titles
      const pdfHeaderRow2 = [
        '',
        '',
        '',
        ...sortedJobs.map((j) => j.title || 'Job'),
        '',
        '',
        '',
      ];
      const jobHeaderStyle = {
        font: { name: 'Arial', sz: 9, bold: true, color: { rgb: '1E293B' } },
        fill: { fgColor: { rgb: 'E2E8F0' } },
        alignment: { vertical: 'center', horizontal: 'center', wrapText: true },
        border: thinBorder,
      };
      wsPdfData.push(
        pdfHeaderRow2.map((h, i) =>
          i >= 3 && i < 3 + sortedJobs.length
            ? { v: h, s: jobHeaderStyle }
            : { v: '', s: headerStyle }
        )
      );

      const wsPdfRowsMeta: Array<{ hpt: number }> = [
        { hpt: 32 },
        { hpt: 24 },
        { hpt: 26 },
        { hpt: 36 },
      ];

      // Pre-index approved pay per (job, user) để tránh O(U * J * A)
      const jobPayMaps = sortedJobs.map((j) => {
        const payMap = new Map<string, number>();
        for (const a of j.assignments || []) {
          if (a.status === 'APPROVED') {
            payMap.set(a.userId, (payMap.get(a.userId) || 0) + (Number(a.dailyPay) || 0));
          }
        }
        return payMap;
      });

      eligibleRows.forEach((r, idx) => {
        const rowBg = idx % 2 === 1 ? 'F8FAFC' : 'FFFFFF';
        const cellS = (align: 'left' | 'center' | 'right' = 'center', bold = false, color = '1E293B') => ({
          font: { name: 'Arial', sz: 10, bold, color: { rgb: color } },
          fill: { fgColor: { rgb: rowBg } },
          alignment: { vertical: 'center', horizontal: align },
          border: thinBorder,
        });

        const jobCells = jobPayMaps.map((payMap) => {
          const pay = payMap.get(r.userId) || 0;
          if (pay === 0) {
            return { v: '', t: 's', s: cellS('center') };
          }
          return {
            v: pay,
            t: 'n',
            z: '#,##0',
            s: {
              font: { name: 'Arial', sz: 10, bold: true, color: { rgb: '047857' } },
              fill: { fgColor: { rgb: 'ECFDF5' } },
              alignment: { vertical: 'center', horizontal: 'right' },
              border: thinBorder,
            },
          };
        });

        wsPdfData.push([
          { v: idx + 1, t: 'n', s: cellS('center', true, '64748B') },
          { v: r.name, t: 's', s: cellS('left', true, '0F172A') },
          r.fixedSalary > 0
            ? {
                v: r.fixedSalary,
                t: 'n',
                z: '#,##0',
                s: {
                  font: { name: 'Arial', sz: 10, bold: true, color: { rgb: '0284C7' } },
                  fill: { fgColor: { rgb: rowBg } },
                  alignment: { vertical: 'center', horizontal: 'right' },
                  border: thinBorder,
                },
              }
            : { v: 0, t: 'n', s: cellS('right') },
          ...jobCells,
          {
            v: (r.totalVariablePay || 0) + (r.totalDirectPayout || 0),
            t: 'n',
            z: '#,##0',
            s: {
              font: { name: 'Arial', sz: 10, bold: true, color: { rgb: '047857' } },
              fill: { fgColor: { rgb: rowBg } },
              alignment: { vertical: 'center', horizontal: 'right' },
              border: thinBorder,
            },
          },
          {
            v: r.totalSalary || 0,
            t: 'n',
            z: '#,##0',
            s: {
              font: { name: 'Arial', sz: 10, bold: true, color: { rgb: '006660' } },
              fill: { fgColor: { rgb: 'F0FDFA' } },
              alignment: { vertical: 'center', horizontal: 'right' },
              border: thinBorder,
            },
          },
          { v: r.payoutSource || 'Tâm chuyển', t: 's', s: cellS('center', true) },
        ]);
        wsPdfRowsMeta.push({ hpt: 24 });
      });

      // Total Row
      const pdfTotalStyle = (align: 'center' | 'right' = 'right', color = '006660') => ({
        font: { name: 'Arial', sz: 11, bold: true, color: { rgb: color } },
        fill: { fgColor: { rgb: 'CCFBF1' } },
        alignment: { vertical: 'center', horizontal: align },
        border: thinBorder,
      });

      const jobTotals = jobPayMaps.map((payMap) => {
        let jSum = 0;
        for (const r of eligibleRows) {
          jSum += payMap.get(r.userId) || 0;
        }
        return {
          v: jSum,
          t: 'n',
          z: '#,##0',
          s: pdfTotalStyle('right', '047857'),
        };
      });

      wsPdfData.push([
        { v: '', s: pdfTotalStyle('center') },
        { v: 'TỔNG CỘNG', s: pdfTotalStyle('center', '005F5A') },
        { v: data.summary.totalFixedSalary, t: 'n', z: '#,##0', s: pdfTotalStyle('right', '0284C7') },
        ...jobTotals,
        { v: data.summary.totalVariableSalary + data.summary.totalDirectSalary, t: 'n', z: '#,##0', s: pdfTotalStyle('right', '047857') },
        { v: data.summary.grandTotal, t: 'n', z: '#,##0', s: pdfTotalStyle('right', '005F5A') },
        { v: '', s: pdfTotalStyle('center') },
      ]);
      wsPdfRowsMeta.push({ hpt: 30 });

      // Routing breakdown rows
      wsPdfData.push(Array(totalPdfCols).fill({ v: '' }));
      wsPdfRowsMeta.push({ hpt: 16 });

      const tamSum = eligibleRows
        .filter((r) => (r.payoutSource || '').toLowerCase().includes('tâm'))
        .reduce((sum, r) => sum + (r.totalSalary || 0), 0);
      const ngocSum = eligibleRows
        .filter((r) => {
          const src = (r.payoutSource || '').toLowerCase();
          return src.includes('ngọc') || src === 'nc';
        })
        .reduce((sum, r) => sum + (r.totalSalary || 0), 0);
      const otherSum = eligibleRows
        .filter((r) => {
          const src = (r.payoutSource || '').toLowerCase();
          return !src.includes('tâm') && !src.includes('ngọc') && src !== 'nc';
        })
        .reduce((sum, r) => sum + (r.totalSalary || 0), 0);

      const routeStyle = (bold = true, color = '0F172A') => ({
        font: { name: 'Arial', sz: 10, bold, color: { rgb: color } },
        alignment: { vertical: 'center', horizontal: 'left' },
      });

      wsPdfData.push([
        { v: '', s: routeStyle() },
        { v: 'ĐỐI SOÁT NGUỒN CHUYỂN KHOẢN:', s: routeStyle(true, '007A73') },
        { v: '', s: routeStyle() },
      ]);
      wsPdfRowsMeta.push({ hpt: 20 });

      wsPdfData.push([
        { v: '', s: routeStyle() },
        { v: `• Tâm chuyển: ${tamSum.toLocaleString('vi-VN')} đ`, s: routeStyle(true, '0284C7') },
        { v: '', s: routeStyle() },
      ]);
      wsPdfRowsMeta.push({ hpt: 20 });

      wsPdfData.push([
        { v: '', s: routeStyle() },
        { v: `• Ngọc chuyển: ${ngocSum.toLocaleString('vi-VN')} đ`, s: routeStyle(true, '7C3AED') },
        { v: '', s: routeStyle() },
      ]);
      wsPdfRowsMeta.push({ hpt: 20 });

      if (otherSum > 0) {
        wsPdfData.push([
          { v: '', s: routeStyle() },
          { v: `• Nguồn chi khác: ${otherSum.toLocaleString('vi-VN')} đ`, s: routeStyle(true, 'D97706') },
          { v: '', s: routeStyle() },
        ]);
        wsPdfRowsMeta.push({ hpt: 20 });
      }

      wsPdfData.push([
        { v: '', s: routeStyle() },
        { v: `• TỔNG LƯƠNG: ${data.summary.grandTotal.toLocaleString('vi-VN')} đ`, s: routeStyle(true, '005F5A') },
        { v: '', s: routeStyle() },
      ]);
      wsPdfRowsMeta.push({ hpt: 24 });

      const wsPdf = XLSXStyle.utils.aoa_to_sheet(wsPdfData);
      wsPdf['!merges'] = [
        { s: { r: 0, c: 0 }, e: { r: 0, c: totalPdfCols - 1 } },
        { s: { r: 1, c: 0 }, e: { r: 1, c: totalPdfCols - 1 } },
      ];
      wsPdf['!cols'] = [
        { wch: 6 },
        { wch: 25 },
        { wch: 16 },
        ...sortedJobs.map(() => ({ wch: 18 })),
        { wch: 18 },
        { wch: 20 },
        { wch: 16 },
      ];
      wsPdf['!rows'] = wsPdfRowsMeta;

      XLSXStyle.utils.book_append_sheet(wb, wsPdf, `Bang_Luong_PDF_T${monthStr}_${data.year}`);
    }

    XLSXStyle.utils.book_append_sheet(wb, ws1, `Bang_Tong_Hop_T${monthStr}_${data.year}`);
    XLSXStyle.utils.book_append_sheet(wb, ws2, `Ma_Tran_Ngay_T${monthStr}_${data.year}`);

    XLSXStyle.writeFile(
      wb,
      `Bang_Luong_UTH_TV_Thang_${monthStr}_${data.year}.xlsx`
    );
  },
};
