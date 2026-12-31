import type { Job } from '../models/entities';

type CalendarJob = Pick<Job, 'title' | 'date' | 'endDate' | 'shiftTime' | 'location'>;
const timeZone = 'Asia/Ho_Chi_Minh';
const hour = 60 * 60 * 1000;
const day = 24 * hour;

function calendarDate(date: string) {
  const value = date.split('T')[0];
  const timestamp = Date.parse(value + 'T00:00:00Z');
  if (!Number.isFinite(timestamp) || new Date(timestamp).toISOString().slice(0, 10) !== value) {
    return null;
  }
  return timestamp;
}

function googleDate(timestamp: number, allDay = false) {
  const iso = new Date(timestamp).toISOString().replace(/[-:]/g, '');
  return allDay ? iso.slice(0, 8) : iso.slice(0, 15) + 'Z';
}

export function getJobCalendarLink(job: CalendarJob, department: string) {
  const first = calendarDate(job.date);
  const last = job.endDate ? calendarDate(job.endDate) : first;
  if (first === null || last === null || last < first) return null;

  const times = Array.from((job.shiftTime || '').matchAll(/\b(\d{1,2})[:h](\d{2})\b/gi));
  if (times.some(([, h, m]) => Number(h) > 23 || Number(m) > 59)) return null;

  // Job dates are inclusive. Google uses an exclusive end for all-day events.
  let dates = googleDate(first, true) + '/' + googleDate(last + day, true);
  const untilEndOfDay = times.length === 1;
  if (times.length) {
    // UTH schedules use Vietnam time (UTC+7), independent of the viewer's device.
    const vietnamMidnight = 7 * hour;
    const [from, to] = times.map(([, h, m]) => Number(h) * hour + Number(m) * 60000);
    const start = first - vietnamMidnight + from;
    let end = last - vietnamMidnight + (to ?? day - 60000);
    if (end < start) end += day;
    if (end === start) end += 60000;
    dates = googleDate(start) + '/' + googleDate(end);
  }

  const url = new URL('https://calendar.google.com/calendar/r/eventedit');
  url.searchParams.set('action', 'TEMPLATE');
  url.searchParams.set('text', job.title);
  url.searchParams.set('dates', dates);
  url.searchParams.set('stz', timeZone);
  url.searchParams.set('etz', timeZone);
  if (job.location?.trim()) url.searchParams.set('location', job.location.trim());
  url.searchParams.set('details', 'UTH-TV · ' + department);
  return { href: url.href, untilEndOfDay };
}
