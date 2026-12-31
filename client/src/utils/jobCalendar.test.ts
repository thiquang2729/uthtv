import { describe, expect, it } from 'vitest';
import { getJobCalendarLink } from './jobCalendar';

const job = {
  title: 'Lễ khai mạc giải bóng đá sinh viên Việt Nam',
  date: '2027-01-04',
  shiftTime: 'Từ 13:30',
  location: 'Sân Vận Động Trường ĐH Tôn Đức Thắng',
};

function params(changes: Partial<Parameters<typeof getJobCalendarLink>[0]> = {}) {
  const link = getJobCalendarLink({ ...job, ...changes }, 'Ban Kỹ thuật');
  return new URL(link!.href).searchParams;
}

describe('Google Calendar job links', () => {
  it('opens the editor with the job name, location and department', () => {
    const link = getJobCalendarLink(job, 'Ban Kỹ thuật')!;
    expect(link.href).toMatch(/^https:\/\/calendar\.google\.com\/calendar\/r\/eventedit\?/);
    const query = params({ title: 'Lễ khai mạc & giao lưu #1' });
    expect(query.get('action')).toBe('TEMPLATE');
    expect(query.get('text')).toBe('Lễ khai mạc & giao lưu #1');
    expect(query.get('location')).toBe(job.location);
    expect(query.get('details')).toBe('UTH-TV · Ban Kỹ thuật');
    expect(query.get('stz')).toBe('Asia/Ho_Chi_Minh');
    expect(query.get('etz')).toBe('Asia/Ho_Chi_Minh');
  });

  it('ends a start-only job at 23:59 in Vietnam', () => {
    expect(params().get('dates')).toBe('20270104T063000Z/20270104T165900Z');
  });

  it('uses the final day of a multi-day job and handles UTC date boundaries', () => {
    expect(params({ shiftTime: 'Từ 6h15', endDate: '2027-01-06' }).get('dates'))
      .toBe('20270103T231500Z/20270106T165900Z');
  });

  it('preserves an explicit end time', () => {
    expect(params({ shiftTime: '14:37 - 17:30' }).get('dates'))
      .toBe('20270104T073700Z/20270104T103000Z');
  });

  it('handles overnight shifts', () => {
    expect(params({ shiftTime: '22:00 – 01:30' }).get('dates'))
      .toBe('20270104T150000Z/20270104T183000Z');
  });

  it('uses an exclusive end date for all-day jobs', () => {
    expect(params({ shiftTime: undefined, endDate: '2027-01-05' }).get('dates'))
      .toBe('20270104/20270106');
  });

  it('keeps an event starting at 23:59 within the last minute of the day', () => {
    expect(params({ shiftTime: 'Từ 23:59' }).get('dates'))
      .toBe('20270104T165900Z/20270104T170000Z');
  });

  it('does not generate links for invalid dates or times', () => {
    expect(getJobCalendarLink({ ...job, date: '2027-02-30' }, 'UTH')).toBeNull();
    expect(getJobCalendarLink({ ...job, shiftTime: 'Từ 25:10' }, 'UTH')).toBeNull();
  });
});
