import dayjs from 'dayjs';
import type { Job } from '../models/entities';

export function jobEditValues(job: Job) {
  const times = Array.from((job.shiftTime || '').matchAll(/\b(\d{1,2})[:h](\d{2})\b/gi),
    ([, h, m]) => h.padStart(2, '0') + ':' + m);
  return {
    title: job.title,
    date: job.date,
    endDate: job.endDate || job.date,
    startTime: times[0] || '',
    endTime: times[1] || '',
    location: job.location || '',
    maxParticipants: job.maxParticipants?.toString() ?? '',
    campaignId: job.campaignId || '',
    driveFolderUrl: job.driveFolderUrl || '',
    description: job.description || '',
  };
}

export type JobEditValues = ReturnType<typeof jobEditValues>;

export function jobEditPatch(job: Job, values: JobEditValues) {
  const original = jobEditValues(job);
  const title = values.title.trim();
  const location = values.location.trim();
  const drive = values.driveFolderUrl.trim();
  const capacity = values.maxParticipants ? Number(values.maxParticipants) : null;
  const { date, endDate, startTime, endTime } = values;
  if (!title) throw new Error('Vui lòng nhập tên Job.');
  if (!location && original.location) throw new Error('Vui lòng nhập địa điểm.');
  if (!date || !endDate || endDate < date) {
    throw new Error('Ngày kết thúc phải từ ngày bắt đầu trở đi.');
  }
  const scheduleChanged = date !== original.date || endDate !== original.endDate ||
    startTime !== original.startTime || endTime !== original.endTime;
  if (scheduleChanged && endTime && (!startTime || (date === endDate && endTime <= startTime))) {
    throw new Error('Giờ kết thúc phải sau giờ bắt đầu.');
  }
  if (drive && drive !== original.driveFolderUrl && !/^https?:\/\/[^\s/]+/i.test(drive)) {
    throw new Error('Liên kết Google Drive không hợp lệ.');
  }
  if (capacity !== null && (!Number.isSafeInteger(capacity) || capacity < 1)) {
    throw new Error('Số người tối đa phải là số nguyên dương.');
  }
  const active = job.assignments.filter(a => a.isActive !== false && a.status !== 'REJECTED').length;
  if (capacity !== null && capacity < active && values.maxParticipants !== original.maxParticipants) {
    throw new Error(`Đã có ${active} người tham gia. Số người tối đa không thể thấp hơn.`);
  }

  const patch: {
    title?: string;
    date?: string;
    endDate?: string;
    shiftTime?: string | null;
    location?: string;
    description?: string | null;
    driveFolderUrl?: string | null;
    campaignId?: string | null;
    maxParticipants?: number | null;
  } = {};
  if (title !== original.title.trim()) patch.title = title;
  if (location !== original.location.trim()) patch.location = location;
  if (values.description.trim() !== original.description.trim()) patch.description = values.description.trim() || null;
  if (drive !== original.driveFolderUrl.trim()) patch.driveFolderUrl = drive || null;
  if (values.campaignId !== original.campaignId) patch.campaignId = values.campaignId || null;
  if (values.maxParticipants !== original.maxParticipants) patch.maxParticipants = capacity;
  if (date !== original.date) patch.date = date;
  if (endDate !== original.endDate || patch.date) patch.endDate = endDate;
  if (scheduleChanged) {
    const shift = startTime ? (endTime ? `${startTime} - ${endTime}` : `Từ ${startTime}`) : '';
    const suffix = endDate !== date ? `· Đến ${dayjs(endDate).format('DD/MM/YYYY')}` : '';
    patch.shiftTime = [shift, suffix].filter(Boolean).join(' ') || null;
  }
  return patch;
}
