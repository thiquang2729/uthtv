import { beforeEach, describe, expect, it, vi } from 'vitest';
import { payrollController } from './payrollController';
import { userRepository } from '../models/repositories/userRepository';
import { jobRepository } from '../models/repositories/jobRepository';
import { payrollRepository } from '../models/repositories/payrollRepository';
import type { Job, SalaryPeriod, User } from '../models/entities';

vi.mock('../models/repositories/userRepository', () => ({ userRepository: { findAllActive: vi.fn() } }));
vi.mock('../models/repositories/jobRepository', () => ({ jobRepository: { findJobs: vi.fn() } }));
vi.mock('../models/repositories/payrollRepository', () => ({ payrollRepository: {
  findPeriodByMonthYear: vi.fn(), insertPeriod: vi.fn(), findPeriodUserSalaries: vi.fn(),
  findDirectPayouts: vi.fn(), findPayoutRoutings: vi.fn(), updatePeriodStatus: vi.fn(),
} }));
vi.mock('xlsx-js-style', () => ({ default: {} }));

const user: User = {
  id: 'u1', name: 'Test User', email: 'test@example.invalid', role: 'EMPLOYEE',
  department: 'TECHNICAL', baseSalary: 1000, active: true, isActive: true,
};
const period: SalaryPeriod = {
  id: 'p1', month: 2, year: 2024, title: 'Test period', status: 'DRAFT', isLocked: false,
};
const job = (id: string, date: string, pay: number, status: 'APPROVED' | 'PENDING' | 'REJECTED' = 'APPROVED'): Job => ({
  id, date, title: id, status: 'ACTIVE', deviceAssignments: [],
  assignments: [{ id: `a-${id}`, jobId: id, userId: 'u1', role: 'CAMERA', dailyPay: pay, status }],
});

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(userRepository.findAllActive).mockResolvedValue([user]);
  vi.mocked(jobRepository.findJobs).mockResolvedValue([]);
  vi.mocked(payrollRepository.findPeriodByMonthYear).mockResolvedValue(period);
  vi.mocked(payrollRepository.findPeriodUserSalaries).mockResolvedValue([]);
  vi.mocked(payrollRepository.findDirectPayouts).mockResolvedValue([]);
  vi.mocked(payrollRepository.findPayoutRoutings).mockResolvedValue([]);
});

describe('payroll matrix', () => {
  it('adds fixed salary, approved job payments and direct payouts', async () => {
    vi.mocked(jobRepository.findJobs).mockResolvedValue([
      job('j1', '2024-02-10', 200), job('j2', '2024-02-10', 300), job('j3', '2024-02-11', 50),
    ]);
    vi.mocked(payrollRepository.findDirectPayouts).mockResolvedValue([
      { id: 'dp1', user_id: 'u1', amount: '75' }, { id: 'dp2', user_id: 'other', amount: 999 },
    ]);
    const result = await payrollController.getMatrix(2, 2024);
    expect(result.rows[0]).toMatchObject({
      fixedSalary: 1000, totalVariablePay: 550, totalDirectPayout: 75,
      totalSalary: 1625, totalWorkDays: 2, jobsCount: 3,
    });
    expect(result.rows[0].dailyData[10].amount).toBe(500);
    expect(result.summary.grandTotal).toBe(1625);
  });

  it('uses a period-specific zero salary rather than falling back to base salary', async () => {
    vi.mocked(payrollRepository.findPeriodUserSalaries).mockResolvedValue([{ user_id: 'u1', fixed_salary: 0 }]);
    expect((await payrollController.getMatrix(2, 2024)).rows[0].fixedSalary).toBe(0);
  });

  it('excludes SUPER_ADMIN from payroll', async () => {
    vi.mocked(userRepository.findAllActive).mockResolvedValue([user, { ...user, id: 'root', role: 'SUPER_ADMIN' }]);
    const result = await payrollController.getMatrix(2, 2024);
    expect(result.rows.map((r) => r.userId)).toEqual(['u1']);
    expect(result.summary.totalMembers).toBe(1);
  });

  it('excludes rejected assignments', async () => {
    vi.mocked(jobRepository.findJobs).mockResolvedValue([job('j1', '2024-02-10', 500, 'REJECTED')]);
    expect((await payrollController.getMatrix(2, 2024)).rows[0])
      .toMatchObject({ totalVariablePay: 0, totalWorkDays: 0, jobsCount: 0 });
  });

  it.each([[2, 2024, 29], [2, 2025, 28], [4, 2025, 30], [1, 2025, 31]])(
    'generates all days for month=%i year=%i', async (month, year, days) => {
      const result = await payrollController.getMatrix(month, year);
      expect(result.daysInMonth).toBe(days);
      expect(result.days).toHaveLength(days);
      expect(result.days[days - 1]).toBe(days);
    }
  );

  it.fails('BUG-01: does not pay a pending assignment before approval', async () => {
    vi.mocked(jobRepository.findJobs).mockResolvedValue([job('j1', '2024-02-10', 500, 'PENDING')]);
    expect((await payrollController.getMatrix(2, 2024)).rows[0].totalVariablePay).toBe(0);
  });

  it.fails('BUG-02a: propagates a user directory failure instead of returning an empty payroll', async () => {
    vi.mocked(userRepository.findAllActive).mockRejectedValue(new Error('directory unavailable'));
    await expect(payrollController.getMatrix(2, 2024)).rejects.toThrow('directory unavailable');
  });

  it.fails('BUG-02b: propagates a job query failure instead of showing zero job pay', async () => {
    vi.mocked(jobRepository.findJobs).mockRejectedValue(new Error('jobs unavailable'));
    await expect(payrollController.getMatrix(2, 2024)).rejects.toThrow('jobs unavailable');
  });
});

describe('period approval', () => {
  it('resolves an existing virtual period ID and locks it', async () => {
    await payrollController.approvePeriod('2024-02', 'Reviewer');
    expect(payrollRepository.updatePeriodStatus).toHaveBeenCalledWith('p1', expect.objectContaining({
      status: 'APPROVED', is_locked: true, approved_by: 'Reviewer',
    }));
    expect(payrollRepository.insertPeriod).not.toHaveBeenCalled();
  });

  it('creates a missing virtual period before approval', async () => {
    vi.mocked(payrollRepository.findPeriodByMonthYear).mockResolvedValue(null);
    vi.mocked(payrollRepository.insertPeriod).mockResolvedValue(period);
    await payrollController.approvePeriod('2024-02');
    expect(payrollRepository.insertPeriod).toHaveBeenCalledWith(2, 2024, expect.any(String));
    expect(payrollRepository.updatePeriodStatus).toHaveBeenCalledWith('p1', expect.any(Object));
  });

  it('clears approval metadata when reopening a period', async () => {
    await payrollController.reopenPeriod('p1');
    expect(payrollRepository.updatePeriodStatus).toHaveBeenCalledWith('p1', {
      status: 'DRAFT', is_locked: false, approved_by: null, approved_at: null,
    });
  });
});
