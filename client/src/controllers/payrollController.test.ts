import { describe, it, expect, vi, beforeEach } from 'vitest';
import { payrollController } from './payrollController';
import { userRepository } from '../models/repositories/userRepository';
import { jobRepository } from '../models/repositories/jobRepository';
import { payrollRepository } from '../models/repositories/payrollRepository';

vi.mock('../models/repositories/userRepository', () => ({
  userRepository: {
    findAllActive: vi.fn(),
  },
}));

vi.mock('../models/repositories/jobRepository', () => ({
  jobRepository: {
    findJobs: vi.fn(),
  },
}));

vi.mock('../models/repositories/payrollRepository', () => ({
  payrollRepository: {
    findPeriodByMonthYear: vi.fn(),
    insertPeriod: vi.fn(),
    findPeriodUserSalaries: vi.fn(),
    findDirectPayouts: vi.fn(),
    findPayoutRoutings: vi.fn(),
    updatePeriodStatus: vi.fn(),
    upsertPeriodUserSalary: vi.fn(),
    insertDirectPayout: vi.fn(),
    deleteDirectPayoutById: vi.fn(),
    insertPayoutRouting: vi.fn(),
    updatePayoutRoutingById: vi.fn(),
    deletePayoutRoutingById: vi.fn(),
  },
}));

describe('payrollController', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('getMatrix', () => {
    const mockUsers = [
      {
        id: 'u1',
        name: 'Nguyen Van A',
        email: 'a@uth.edu.vn',
        role: 'EMPLOYEE',
        department: 'TECHNICAL',
        baseSalary: 0,
        isActive: true,
      },
      {
        id: 'u2',
        name: 'Admin B',
        email: 'admin@uth.edu.vn',
        role: 'ADMIN',
        department: 'CONTENT',
        baseSalary: 8000000,
        isActive: true,
      },
    ] as any;

    const mockPeriod = {
      id: 'period-1',
      month: 11,
      year: 2026,
      title: 'Kỳ Lương Tháng 11/2026',
      status: 'DRAFT',
      isLocked: false,
    } as any;

    it('calculates fixed salary and fallback for admin roles', async () => {
      vi.mocked(userRepository.findAllActive).mockResolvedValue(mockUsers);
      vi.mocked(jobRepository.findJobs).mockResolvedValue([]);
      vi.mocked(payrollRepository.findPeriodByMonthYear).mockResolvedValue(mockPeriod);
      vi.mocked(payrollRepository.findPeriodUserSalaries).mockResolvedValue([]);
      vi.mocked(payrollRepository.findDirectPayouts).mockResolvedValue([]);
      vi.mocked(payrollRepository.findPayoutRoutings).mockResolvedValue([]);

      const result = await payrollController.getMatrix(11, 2026);
      expect(result.rows).toHaveLength(2);
      const adminRow = result.rows.find((r) => r.userId === 'u2');
      expect(adminRow?.fixedSalary).toBe(8000000);
      expect(result.summary.totalFixedSalary).toBe(8000000);
    });

    it('calculates direct payouts into totalSalary', async () => {
      vi.mocked(userRepository.findAllActive).mockResolvedValue(mockUsers);
      vi.mocked(jobRepository.findJobs).mockResolvedValue([]);
      vi.mocked(payrollRepository.findPeriodByMonthYear).mockResolvedValue(mockPeriod);
      vi.mocked(payrollRepository.findPeriodUserSalaries).mockResolvedValue([]);
      vi.mocked(payrollRepository.findDirectPayouts).mockResolvedValue([
        { id: 'dp1', user_id: 'u1', amount: 500000, reason: 'Thuong nong', date: '2026-11-13' },
      ]);
      vi.mocked(payrollRepository.findPayoutRoutings).mockResolvedValue([]);

      const result = await payrollController.getMatrix(11, 2026);
      const empRow = result.rows.find((r) => r.userId === 'u1');
      expect(empRow?.totalDirectPayout).toBe(500000);
      expect(empRow?.totalSalary).toBe(500000);
      expect(result.summary.totalDirectSalary).toBe(500000);
    });

    it('creates new salary period if not found in database', async () => {
      vi.mocked(userRepository.findAllActive).mockResolvedValue(mockUsers);
      vi.mocked(jobRepository.findJobs).mockResolvedValue([]);
      vi.mocked(payrollRepository.findPeriodByMonthYear).mockResolvedValue(null);
      vi.mocked(payrollRepository.insertPeriod).mockResolvedValue(mockPeriod);
      vi.mocked(payrollRepository.findPeriodUserSalaries).mockResolvedValue([]);
      vi.mocked(payrollRepository.findDirectPayouts).mockResolvedValue([]);
      vi.mocked(payrollRepository.findPayoutRoutings).mockResolvedValue([]);

      const result = await payrollController.getMatrix(11, 2026);
      expect(payrollRepository.insertPeriod).toHaveBeenCalledWith(
        11,
        2026,
        'Kỳ Lương Tháng 11/2026'
      );
      expect(result.period?.id).toBe('period-1');
    });

    it('excludes inactive users and SUPER_ADMIN from payroll rows', async () => {
      vi.mocked(userRepository.findAllActive).mockResolvedValue([
        ...mockUsers,
        { id: 'u3', name: 'User nghi viec', role: 'EMPLOYEE', isActive: false },
        { id: 'u_super', name: 'Thong Tri', role: 'SUPER_ADMIN', baseSalary: 0, isActive: true },
      ] as any);
      vi.mocked(jobRepository.findJobs).mockResolvedValue([]);
      vi.mocked(payrollRepository.findPeriodByMonthYear).mockResolvedValue(mockPeriod);
      vi.mocked(payrollRepository.findPeriodUserSalaries).mockResolvedValue([]);
      vi.mocked(payrollRepository.findDirectPayouts).mockResolvedValue([]);
      vi.mocked(payrollRepository.findPayoutRoutings).mockResolvedValue([]);

      const result = await payrollController.getMatrix(11, 2026);
      expect(result.rows).toHaveLength(2);
      expect(result.rows.some((r) => r.userId === 'u3')).toBe(false);
      expect(result.rows.some((r) => r.userId === 'u_super')).toBe(false);
      expect(result.summary.totalFixedSalary).toBe(8000000);
    });

    it('falls back to virtual safePeriod when insertPeriod fails due to RLS for EMPLOYEE', async () => {
      vi.mocked(userRepository.findAllActive).mockResolvedValue(mockUsers);
      vi.mocked(jobRepository.findJobs).mockResolvedValue([]);
      vi.mocked(payrollRepository.findPeriodByMonthYear).mockResolvedValue(null);
      vi.mocked(payrollRepository.insertPeriod).mockRejectedValue(new Error('42501: row-level security'));

      const result = await payrollController.getMatrix(12, 2026);
      expect(result.period?.id).toBe('2026-12');
      expect(result.period?.status).toBe('DRAFT');
      expect(result.rows).toHaveLength(2);
    });

    it('generates dailyData for worked days and counts work days', async () => {
      const mockJobs = [
        {
          id: 'j1',
          date: '2026-11-05',
          title: 'Job ngay 5',
          assignments: [
            { id: 'a1', userId: 'u1', role: 'CAM_OP', dailyPay: 200000, status: 'APPROVED' },
          ],
        },
      ] as any;

      vi.mocked(userRepository.findAllActive).mockResolvedValue([mockUsers[0]]);
      vi.mocked(jobRepository.findJobs).mockResolvedValue(mockJobs);
      vi.mocked(payrollRepository.findPeriodByMonthYear).mockResolvedValue(mockPeriod);
      vi.mocked(payrollRepository.findPeriodUserSalaries).mockResolvedValue([]);
      vi.mocked(payrollRepository.findDirectPayouts).mockResolvedValue([]);
      vi.mocked(payrollRepository.findPayoutRoutings).mockResolvedValue([]);

      const result = await payrollController.getMatrix(11, 2026);
      const row = result.rows[0];
      expect(row.dailyData[5]).toBeDefined();
      expect(row.dailyData[5].amount).toBe(200000);
      expect(row.totalWorkDays).toBe(1);
    });

    it('maps period custom fixed salary and payout source correctly', async () => {
      vi.mocked(userRepository.findAllActive).mockResolvedValue([mockUsers[0]]);
      vi.mocked(jobRepository.findJobs).mockResolvedValue([]);
      vi.mocked(payrollRepository.findPeriodByMonthYear).mockResolvedValue(mockPeriod);
      vi.mocked(payrollRepository.findPeriodUserSalaries).mockResolvedValue([
        { user_id: 'u1', fixed_salary: 3000000, payout_source: 'Ngoc chuyen', delegate_note: 'Uy quyen' },
      ]);
      vi.mocked(payrollRepository.findDirectPayouts).mockResolvedValue([]);
      vi.mocked(payrollRepository.findPayoutRoutings).mockResolvedValue([]);

      const result = await payrollController.getMatrix(11, 2026);
      const row = result.rows[0];
      expect(row.fixedSalary).toBe(3000000);
      expect(row.payoutSource).toBe('Ngoc chuyen');
      expect(row.delegateNote).toBe('Uy quyen');
    });

    it('BUG-01: only add pay for APPROVED shifts, do not add money of PENDING shifts to totalVariablePay', async () => {
      const mockJobsWithPending = [
        {
          id: 'j1',
          date: '2026-11-10',
          title: 'Ca quay da xong',
          assignments: [
            { id: 'a1', userId: 'u1', dailyPay: 400000, status: 'APPROVED' },
          ],
        },
        {
          id: 'j2',
          date: '2026-11-12',
          title: 'Ca quay chua duyet',
          assignments: [
            { id: 'a2', userId: 'u1', dailyPay: 500000, status: 'PENDING' },
          ],
        },
      ] as any;

      vi.mocked(userRepository.findAllActive).mockResolvedValue([mockUsers[0]]);
      vi.mocked(jobRepository.findJobs).mockResolvedValue(mockJobsWithPending);
      vi.mocked(payrollRepository.findPeriodByMonthYear).mockResolvedValue(mockPeriod);
      vi.mocked(payrollRepository.findPeriodUserSalaries).mockResolvedValue([]);
      vi.mocked(payrollRepository.findDirectPayouts).mockResolvedValue([]);
      vi.mocked(payrollRepository.findPayoutRoutings).mockResolvedValue([]);

      const result = await payrollController.getMatrix(11, 2026);
      const row = result.rows[0];

      // BUG-01 assertion: Pending shift is kept in assignments/dailyData for display, but its dailyPay is NOT added to totalVariablePay
      expect(row.totalVariablePay).toBe(400000);
      expect(row.totalSalary).toBe(400000);
      expect(row.dailyData[12].amount).toBe(0);
      expect(row.dailyData[10].amount).toBe(400000);
    });

    it('BUG-02a: throws error when userRepository.findAllActive fails instead of silently returning empty rows', async () => {
      vi.mocked(userRepository.findAllActive).mockRejectedValue(new Error('Failed to fetch users'));
      vi.mocked(jobRepository.findJobs).mockResolvedValue([]);

      await expect(payrollController.getMatrix(11, 2026)).rejects.toThrow('Failed to fetch users');
    });

    it('BUG-02b: throws error when jobRepository.findJobs fails instead of silently returning zero variable pay', async () => {
      vi.mocked(userRepository.findAllActive).mockResolvedValue(mockUsers);
      vi.mocked(jobRepository.findJobs).mockRejectedValue(new Error('Failed to fetch jobs'));

      await expect(payrollController.getMatrix(11, 2026)).rejects.toThrow('Failed to fetch jobs');
    });

    it('MED-01: throws error when period salaries, direct payouts, or period lookup fails instead of silently returning zero', async () => {
      vi.mocked(userRepository.findAllActive).mockResolvedValue(mockUsers);
      vi.mocked(jobRepository.findJobs).mockResolvedValue([]);
      vi.mocked(payrollRepository.findPeriodByMonthYear).mockRejectedValue(
        new Error('Database timeout on salary_periods')
      );

      await expect(payrollController.getMatrix(11, 2026)).rejects.toThrow(
        'Database timeout on salary_periods'
      );

      vi.mocked(payrollRepository.findPeriodByMonthYear).mockResolvedValue(mockPeriod);
      vi.mocked(payrollRepository.findPeriodUserSalaries).mockRejectedValue(
        new Error('Failed to load fixed salaries')
      );
      vi.mocked(payrollRepository.findDirectPayouts).mockResolvedValue([]);
      vi.mocked(payrollRepository.findPayoutRoutings).mockResolvedValue([]);

      await expect(payrollController.getMatrix(11, 2026)).rejects.toThrow(
        'Failed to load fixed salaries'
      );
    });
  });

  describe('period management', () => {
    it('approvePeriod updates status to APPROVED and sets approver', async () => {
      vi.mocked(payrollRepository.updatePeriodStatus).mockResolvedValue({} as any);

      await payrollController.approvePeriod('p1', 'Admin Tam');
      expect(payrollRepository.updatePeriodStatus).toHaveBeenCalledWith('p1', {
        status: 'APPROVED',
        approved_by: 'Admin Tam',
        approved_at: expect.any(String),
        is_locked: true,
      });
    });

    it('lockPeriod updates is_locked state and approves when locking', async () => {
      vi.mocked(payrollRepository.updatePeriodStatus).mockResolvedValue({} as any);

      await payrollController.lockPeriod('p1', true);
      expect(payrollRepository.updatePeriodStatus).toHaveBeenCalledWith('p1', {
        status: 'APPROVED',
        is_locked: true,
      });
    });
  });

  describe('salary and payout mutations', () => {
    it('updateFixedSalary calls payrollRepository.upsertPeriodUserSalary', async () => {
      vi.mocked(payrollRepository.upsertPeriodUserSalary).mockResolvedValue({} as any);

      await payrollController.updateFixedSalary('p1', 'u1', 4000000, 'Tam chuyen', 'Ghi chu');
      expect(payrollRepository.upsertPeriodUserSalary).toHaveBeenCalledWith({
        period_id: 'p1',
        user_id: 'u1',
        fixed_salary: 4000000,
        payout_source: 'Tam chuyen',
        delegate_note: 'Ghi chu',
      });
    });

    it('addDirectPayout calls payrollRepository.insertDirectPayout', async () => {
      vi.mocked(payrollRepository.insertDirectPayout).mockResolvedValue({} as any);

      await payrollController.addDirectPayout('p1', 'u1', 350000, 'Thuong su kien', '2026-11-13');
      expect(payrollRepository.insertDirectPayout).toHaveBeenCalledWith({
        period_id: 'p1',
        user_id: 'u1',
        amount: 350000,
        reason: 'Thuong su kien',
        date: '2026-11-13',
      });
    });

    it('deleteDirectPayout calls deleteDirectPayoutById', async () => {
      vi.mocked(payrollRepository.deleteDirectPayoutById).mockResolvedValue(undefined);

      await payrollController.deleteDirectPayout('dp1');
      expect(payrollRepository.deleteDirectPayoutById).toHaveBeenCalledWith('dp1');
    });

    it('createPayoutRouting inserts routing into repository', async () => {
      vi.mocked(payrollRepository.insertPayoutRouting).mockResolvedValue({} as any);

      await payrollController.createPayoutRouting(
        'p1',
        'Tam chuyen',
        10000000,
        'Nhan vien A'
      );
      expect(payrollRepository.insertPayoutRouting).toHaveBeenCalledWith({
        period_id: 'p1',
        source_name: 'Tam chuyen',
        total_amount: 10000000,
        delegate_recipient: 'Nhan vien A',
        note: undefined,
      });
    });

    it('updatePayoutRouting updates routing by id with mapped fields', async () => {
      vi.mocked(payrollRepository.updatePayoutRoutingById).mockResolvedValue({} as any);

      await payrollController.updatePayoutRouting('pr1', { isCompleted: true });
      expect(payrollRepository.updatePayoutRoutingById).toHaveBeenCalledWith('pr1', {
        is_completed: true,
      });
    });

    it('deletePayoutRouting deletes routing by id', async () => {
      vi.mocked(payrollRepository.deletePayoutRoutingById).mockResolvedValue(undefined);

      await payrollController.deletePayoutRouting('pr1');
      expect(payrollRepository.deletePayoutRoutingById).toHaveBeenCalledWith('pr1');
    });
  });

  describe('High-volume getMatrix scalability', () => {
    it('computes payroll matrix for 2000 users and 1800 assignments in O(U + J*A) under 500ms', async () => {
      const users = Array.from({ length: 2000 }, (_, i) => ({
        id: `u-${i}`,
        name: `User ${i}`,
        email: `u${i}@uth.edu.vn`,
        role: i < 10 ? 'ADMIN' : 'EMPLOYEE',
        department: 'TECHNICAL',
        baseSalary: i < 10 ? 8000000 : 0,
        isActive: true,
      })) as any;

      const jobs = Array.from({ length: 120 }, (_, j) => ({
        id: `j-${j}`,
        date: `2026-12-${String((j % 28) + 1).padStart(2, '0')}`,
        title: `Event ${j}`,
        status: 'ACTIVE',
        isActive: true,
        assignments: Array.from({ length: 15 }, (_, k) => ({
          id: `ja-${j}-${k}`,
          jobId: `j-${j}`,
          userId: `u-${(j * 15 + k) % 2000}`,
          role: 'TECHNICAL',
          dailyPay: 300000,
          status: 'APPROVED',
          isActive: true,
        })),
        deviceAssignments: [],
      })) as any;

      vi.mocked(userRepository.findAllActive).mockResolvedValue(users);
      vi.mocked(jobRepository.findJobs).mockResolvedValue(jobs);
      vi.mocked(payrollRepository.findPeriodByMonthYear).mockResolvedValue({
        id: 'p-scale',
        month: 12,
        year: 2026,
        title: 'Kỳ Lương 12/2026',
        status: 'DRAFT',
        isLocked: false,
      } as any);
      vi.mocked(payrollRepository.findPeriodUserSalaries).mockResolvedValue([]);
      vi.mocked(payrollRepository.findDirectPayouts).mockResolvedValue([]);
      vi.mocked(payrollRepository.findPayoutRoutings).mockResolvedValue([]);

      const t0 = performance.now();
      const result = await payrollController.getMatrix(12, 2026);
      const elapsedMs = performance.now() - t0;

      expect(result.rows).toHaveLength(2000);
      expect(result.summary.totalVariableSalary).toBe(120 * 15 * 300000);
      expect(result.summary.totalFixedSalary).toBe(10 * 8000000);
      expect(elapsedMs).toBeLessThan(500);
    });
  });
});
