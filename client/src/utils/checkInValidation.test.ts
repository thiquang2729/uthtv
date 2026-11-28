import { describe, it, expect } from 'vitest';
import dayjs from 'dayjs';
import { validateEventCheckInTime, validateDeviceCheckOutDate } from './checkInValidation';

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

describe('validateDeviceCheckOutDate', () => {
  it('allows checkout if job date is empty or invalid', () => {
    expect(validateDeviceCheckOutDate().arrived).toBe(true);
    expect(validateDeviceCheckOutDate('invalid-date').arrived).toBe(true);
  });

  it('blocks checkout if job date is in the future (tomorrow)', () => {
    const now = dayjs('2026-11-29 10:00');
    const res = validateDeviceCheckOutDate('2026-11-30', now);
    expect(res.arrived).toBe(false);
    expect(res.formattedDate).toBe('30/11/2026');
    expect(res.errorMessage).toContain('30/11/2026');
    expect(res.errorMessage).toContain('Chưa đến ngày diễn ra sự kiện');
  });

  it('blocks checkout if job date is multiple days in the future', () => {
    const now = dayjs('2026-11-29 10:00');
    const res = validateDeviceCheckOutDate('2026-12-05', now);
    expect(res.arrived).toBe(false);
    expect(res.formattedDate).toBe('05/12/2026');
  });

  it('allows checkout if today is the exact job date', () => {
    const now = dayjs('2026-11-29 07:00');
    const res = validateDeviceCheckOutDate('2026-11-29', now);
    expect(res.arrived).toBe(true);
    expect(res.formattedDate).toBe('29/11/2026');
    expect(res.errorMessage).toBeUndefined();
  });

  it('allows checkout if job date is in the past (yesterday)', () => {
    const now = dayjs('2026-11-29 15:00');
    const res = validateDeviceCheckOutDate('2026-11-28', now);
    expect(res.arrived).toBe(true);
    expect(res.errorMessage).toBeUndefined();
  });

  it('handles ISO timestamps in jobDateStr', () => {
    const nowBefore = dayjs('2026-11-29 23:59');
    const resBefore = validateDeviceCheckOutDate('2026-11-30T00:00:00.000Z', nowBefore);
    expect(resBefore.arrived).toBe(false);

    const nowOnDay = dayjs('2026-11-30 00:01');
    const resOnDay = validateDeviceCheckOutDate('2026-11-30T00:00:00.000Z', nowOnDay);
    expect(resOnDay.arrived).toBe(true);
  });
});
