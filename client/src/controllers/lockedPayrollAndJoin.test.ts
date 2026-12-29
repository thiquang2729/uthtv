import { beforeEach, describe, expect, it, vi } from 'vitest';
import { payrollController } from './payrollController';
import { jobController } from './jobController';
import { payrollRepository } from '../models/repositories/payrollRepository';
import { jobRepository } from '../models/repositories/jobRepository';
import { supabase } from '../core/supabaseClient';

vi.mock('../core/supabaseClient', () => ({
  supabase: { rpc: vi.fn(), from: vi.fn() },
  isSupabaseConfigured: false,
  NESTED_USER_SELECT: '',
}));

const rpc = vi.mocked(supabase.rpc);
const period = {
  id: 'p1', month: 7, year: 2026, title: 'T7', status: 'APPROVED', isLocked: true,
} as const;

beforeEach(() => {
  vi.restoreAllMocks();
  vi.clearAllMocks();
  vi.spyOn(payrollRepository, 'findPeriodByMonthYear').mockResolvedValue(period);
});

describe('closed payroll', () => {
  const snapshot = {
    users: [{ id: 'u1', role: 'ADMIN', name: 'A', base_salary: 8000000, payout_source: 'Quỹ' }],
    jobs: [{ id: 'j1', date: '2026-07-05', title: 'Job A' }],
    assignments: [
      { id: 'a1', job_id: 'j1', user_id: 'u1', daily_pay: 345000, status: 'APPROVED' },
      { id: 'a2', job_id: 'j1', user_id: 'u1', daily_pay: 100000, status: 'PENDING' },
    ],
    devices: [{ job_id: 'j1', operator_id: 'u1', ownership_type: 'PERSONAL' }],
    directPayouts: [{ user_id: 'u1', amount: 50000 }],
    payoutRoutings: [{ id: 'r1', source_name: 'Quỹ', total_amount: 8395000 }],
  };

  it.each(['APPROVED', 'PAID', 'DRAFT'] as const)('uses only frozen inputs for a closed %s period', async status => {
    vi.mocked(payrollRepository.findPeriodByMonthYear).mockResolvedValue({
      ...period, status, isLocked: status === 'DRAFT',
    });
    rpc.mockResolvedValueOnce({ data: snapshot, error: null } as any);
    const matrix = await payrollController.getMatrix(7, 2026);
    expect(rpc).toHaveBeenCalledWith('get_payroll_snapshot', { p_period_id: 'p1', p_user_id: null });
    expect(supabase.from).not.toHaveBeenCalled();
    expect(matrix.period?.isLocked).toBe(true);
    expect(matrix.rows[0]).toMatchObject({
      fixedSalary: 8000000, totalVariablePay: 345000, totalDirectPayout: 50000,
      totalWorkDays: 1, totalSalary: 8395000, payoutSource: 'Quỹ',
    });
    expect(matrix.rows[0].dailyData[5].jobs[0].hasPersonalDevice).toBe(true);
    expect(matrix.summary.grandTotal).toBe(8395000);
    expect(matrix.payoutRoutings[0].totalAmount).toBe(8395000);
  });

  it('uses frozen pay and approved count in the personal portal', async () => {
    rpc.mockResolvedValueOnce({ data: snapshot, error: null } as any);
    const result = await payrollController.getPersonalPayrollSummary('u1', 7, 2026);
    expect(rpc).toHaveBeenCalledWith('get_payroll_snapshot', { p_period_id: 'p1', p_user_id: 'u1' });
    expect(result).toMatchObject({
      fixedSalary: 8000000, closedVariablePay: 345000, closedJobCount: 1, totalDirectPayout: 50000,
    });
  });

  it('does not fall back to live salary when a snapshot fails to load', async () => {
    rpc.mockResolvedValueOnce({ data: null, error: new Error('missing snapshot') } as any);
    await expect(payrollController.getMatrix(7, 2026)).rejects.toThrow('missing snapshot');
    expect(supabase.from).not.toHaveBeenCalled();
  });

  it('requires the database approval function before reporting success', async () => {
    const single = vi.fn().mockResolvedValue({ data: null, error: new Error('RPC missing') });
    rpc.mockReturnValueOnce({ single } as any);
    await expect(payrollController.approvePeriod('p1', 'Admin')).rejects.toThrow('RPC missing');
    expect(rpc).toHaveBeenCalledWith('approve_salary_period', { p_period_id: 'p1', p_approved_by: 'Admin' });
    expect(supabase.from).not.toHaveBeenCalled();
  });
});

describe('job registration', () => {
  const member = { userId: 'u1', role: 'TECHNICAL', dailyPay: 300000 };

  it('returns a device only for a confirmed transaction', async () => {
    rpc.mockResolvedValueOnce({ data: 'a1', error: null } as any);
    await expect(jobController.joinJob('j1', { ...member, deviceId: 'd1' }))
      .resolves.toEqual({ assignmentId: 'a1', deviceId: 'd1' });
    expect(rpc).toHaveBeenCalledWith('join_job_with_device', expect.objectContaining({
      p_device_id: 'd1', p_user_id: 'u1', p_job_id: 'j1',
    }));
    expect(supabase.from).not.toHaveBeenCalled();
  });

  it('propagates device conflicts without a second registration request', async () => {
    rpc.mockResolvedValueOnce({ data: null, error: { code: 'P0001', message: 'Máy đã được mượn' } } as any);
    await expect(jobController.joinJob('j1', { ...member, deviceId: 'd1' }))
      .rejects.toThrow('Máy đã được mượn');
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(supabase.from).not.toHaveBeenCalled();
  });

  it('keeps registration without a device pending', async () => {
    vi.spyOn(jobRepository, 'findJobById').mockResolvedValue({ date: '2099-07-05' } as any);
    const insert = vi.spyOn(jobRepository, 'insertAssignment').mockResolvedValue({ id: 'a1' } as any);
    await expect(jobController.joinJob('j1', member)).resolves.toEqual({ assignmentId: 'a1' });
    expect(insert).toHaveBeenCalledWith(expect.objectContaining({ status: 'PENDING' }));
    expect(rpc).not.toHaveBeenCalled();
  });
});
