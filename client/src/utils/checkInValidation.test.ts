import { describe, it, expect } from 'vitest';
import dayjs from 'dayjs';
import { validateEventCheckInTime } from './checkInValidation';

describe('validateEventCheckInTime', () => {
  it('allows check-in if event date is empty', () => {
    const res = validateEventCheckInTime();
    expect(res.arrived).toBe(true);
  });

  it('blocks check-in if event is tomorrow', () => {
    const now = dayjs('2026-11-29 08:00');
    const res = validateEventCheckInTime('2026-11-30', '08:00 - 12:00', now);
    expect(res.arrived).toBe(false);
    expect(res.errorMessage).toContain('30/11/2026');
  });

  it('blocks check-in if event is today but future time', () => {
    const now = dayjs('2026-11-29 08:30');
    const res = validateEventCheckInTime('2026-11-29', '09:00 - 12:00', now);
    expect(res.arrived).toBe(false);
    expect(res.errorMessage).toContain('09:00');
  });

  it('allows check-in when exact start time arrives', () => {
    const now = dayjs('2026-11-29 09:00');
    const res = validateEventCheckInTime('2026-11-29', '09:00 - 12:00', now);
    expect(res.arrived).toBe(true);
    expect(res.errorMessage).toBeUndefined();
  });

  it('allows check-in after start time arrives', () => {
    const now = dayjs('2026-11-29 09:15');
    const res = validateEventCheckInTime('2026-11-29', '09:00 - 12:00', now);
    expect(res.arrived).toBe(true);
    expect(res.errorMessage).toBeUndefined();
  });

  it('handles "Từ 08:30" format correctly', () => {
    const nowBefore = dayjs('2026-11-29 08:00');
    const resBefore = validateEventCheckInTime('2026-11-29', 'Từ 08:30', nowBefore);
    expect(resBefore.arrived).toBe(false);

    const nowAfter = dayjs('2026-11-29 08:30');
    const resAfter = validateEventCheckInTime('2026-11-29', 'Từ 08:30', nowAfter);
    expect(resAfter.arrived).toBe(true);
  });

  it('handles "14h30" format correctly', () => {
    const nowBefore = dayjs('2026-11-29 14:00');
    const resBefore = validateEventCheckInTime('2026-11-29', '14h30 - 17h00', nowBefore);
    expect(resBefore.arrived).toBe(false);

    const nowAfter = dayjs('2026-11-29 14:35');
    const resAfter = validateEventCheckInTime('2026-11-29', '14h30 - 17h00', nowAfter);
    expect(resAfter.arrived).toBe(true);
  });

  it('handles ISO timestamps in dateStr', () => {
    const nowBefore = dayjs('2026-11-29 07:00');
    const resBefore = validateEventCheckInTime('2026-11-29T00:00:00.000Z', '08:00', nowBefore);
    expect(resBefore.arrived).toBe(false);

    const nowAfter = dayjs('2026-11-29 08:00');
    const resAfter = validateEventCheckInTime('2026-11-29T00:00:00.000Z', '08:00', nowAfter);
    expect(resAfter.arrived).toBe(true);
  });
});
