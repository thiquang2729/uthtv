import { describe, it, expect } from 'vitest';
import { normalizeAuditDetails } from './auditRepository';

describe('normalizeAuditDetails (HIGH-03)', () => {
  it('unwraps migration 002 INSERT payload { new: {...} } into flat object', () => {
    const result = normalizeAuditDetails({
      new: {
        user_id: 'u1',
        amount: 500000,
        reason: 'Thưởng nóng',
      },
    });

    expect(result).toEqual({
      user_id: 'u1',
      amount: 500000,
      reason: 'Thưởng nóng',
    });
  });

  it('unwraps migration 002 DELETE payload { old: {...} } into flat object', () => {
    const result = normalizeAuditDetails({
      old: {
        user_id: 'u2',
        amount: 200000,
        reason: 'Hủy thưởng',
      },
    });

    expect(result).toEqual({
      user_id: 'u2',
      amount: 200000,
      reason: 'Hủy thưởng',
    });
  });

  it('converts migration 002 UPDATE payload { old: {...}, new: {...} } into field-level diffs with context keys', () => {
    const result = normalizeAuditDetails({
      old: {
        id: 'sal-1',
        user_id: 'u1',
        period_id: 'p1',
        fixed_salary: 3000000,
        payout_source: 'Tâm chuyển',
        updated_at: '2026-12-01T00:00:00Z',
      },
      new: {
        id: 'sal-1',
        user_id: 'u1',
        period_id: 'p1',
        fixed_salary: 4500000,
        payout_source: 'Tâm chuyển',
        updated_at: '2026-12-02T00:00:00Z',
      },
    });

    expect(result.fixed_salary).toEqual({ old: 3000000, new: 4500000 });
    expect(result.user_id).toBe('u1');
    expect(result.period_id).toBe('p1');
    expect(result.updated_at).toBeUndefined();
    expect(result.payout_source).toBeUndefined();
  });

  it('preserves migration 005 flat field-level diff format as-is', () => {
    const flat = {
      user_id: 'u1',
      status: { old: 'DRAFT', new: 'APPROVED' },
      is_locked: { old: false, new: true },
    };

    expect(normalizeAuditDetails(flat)).toEqual(flat);
  });
});
