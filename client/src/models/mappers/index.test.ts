import { describe, expect, it } from 'vitest';
import { mapDevice, mapJob, mapJobAssignment, mapSalaryPeriod, mapUser, normalizeRole } from './index';

describe('mappers', () => {
  it.each([null, undefined, '', 'UNKNOWN'])('normalizes unknown role %s without escalating privileges', (role) => {
    expect(normalizeRole(role)).toBe('EMPLOYEE');
  });

  it('preserves explicit inactive status and numeric salary', () => {
    expect(mapUser({ id: 'u1', is_active: false, active: true, base_salary: '1250000' }))
      .toMatchObject({ active: false, isActive: false, baseSalary: 1250000 });
  });

  it('supports the legacy active flag', () => {
    expect(mapUser({ id: 'u1', active: false }).isActive).toBe(false);
  });

  it('normalizes legacy borrowed status', () => {
    expect(mapDevice({ id: 'd1', status: 'BORROWED' }))
      .toMatchObject({ status: 'IN_USE', condition: 'IN_USE' });
  });

  it('preserves a zero assignment payment', () => {
    expect(mapJobAssignment({ id: 'a1', daily_pay: 0, dailyPay: 900 }).dailyPay).toBe(0);
  });

  it('preserves an explicitly unlocked period', () => {
    expect(mapSalaryPeriod({ id: 'p1', is_locked: false, isLocked: true }).isLocked).toBe(false);
  });

  it('removes inactive deliverables', () => {
    expect(mapJob({ id: 'j1', deliverables: [
      { id: 'active', is_active: true }, { id: 'deleted', is_active: false },
    ] }).deliverables?.map((d) => d.id)).toEqual(['active']);
  });

  // Known defects: fails means the expected invariant is currently violated.
  it.fails('BUG-03: excludes inactive job assignments just like deliverables', () => {
    expect(mapJob({ id: 'j1', assignments: [
      { id: 'active', is_active: true }, { id: 'deleted', is_active: false },
    ] }).assignments.map((a) => a.id)).toEqual(['active']);
  });
});
