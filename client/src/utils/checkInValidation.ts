import dayjs from 'dayjs';

export interface EventCheckInValidationResult {
  arrived: boolean;
  formattedStart: string;
  errorMessage?: string;
}

/**
 * Kiểm tra xem đã đến ngày và giờ diễn ra sự kiện hay chưa để cho phép Check-in.
 * Chỉ cho phép Check-in khi thời gian hiện tại >= thời gian bắt đầu của sự kiện.
 */
export function validateEventCheckInTime(
  dateStr?: string,
  shiftTimeStr?: string,
  nowInput?: dayjs.Dayjs
): EventCheckInValidationResult {
  if (!dateStr) {
    return { arrived: true, formattedStart: '' };
  }

  const cleanDate = dateStr.split('T')[0];
  let startHour = 0;
  let startMinute = 0;
  let hasSpecificTime = false;

  if (shiftTimeStr) {
    const timeMatch = shiftTimeStr.match(/(\d{1,2})[:h](\d{2})/i);
    if (timeMatch) {
      startHour = parseInt(timeMatch[1], 10);
      startMinute = parseInt(timeMatch[2], 10);
      hasSpecificTime = true;
    }
  }

  const eventStart = dayjs(
    `${cleanDate} ${String(startHour).padStart(2, '0')}:${String(startMinute).padStart(2, '0')}`
  );

  if (!eventStart.isValid()) {
    return { arrived: true, formattedStart: '' };
  }

  const now = nowInput || dayjs();
  const formattedStart = hasSpecificTime
    ? `${eventStart.format('HH:mm')} ngày ${eventStart.format('DD/MM/YYYY')}`
    : `ngày ${eventStart.format('DD/MM/YYYY')}`;

  const arrived = now.isSame(eventStart) || now.isAfter(eventStart);

  return {
    arrived,
    formattedStart,
    errorMessage: arrived
      ? undefined
      : `Chưa đến ngày và giờ diễn ra sự kiện! Ca làm việc bắt đầu vào lúc ${formattedStart}. Vui lòng quay lại check-in khi tới giờ sự kiện!`,
  };
}

export interface DeviceCheckOutValidationResult {
  arrived: boolean;
  formattedDate: string;
  errorMessage?: string;
}

/**
 * Kiểm tra xem đã đến ngày diễn ra sự kiện hay chưa để cho phép Check-out trả máy.
 * Không cho phép Check-out trả máy khi chưa đến ngày của sự kiện (ngày hiện tại < ngày sự kiện).
 */
export function validateDeviceCheckOutDate(
  jobDateStr?: string,
  nowInput?: dayjs.Dayjs
): DeviceCheckOutValidationResult {
  if (!jobDateStr) {
    return { arrived: true, formattedDate: '' };
  }

  const cleanDate = jobDateStr.split('T')[0];
  const targetDate = dayjs(cleanDate).startOf('day');

  if (!targetDate.isValid()) {
    return { arrived: true, formattedDate: '' };
  }

  const now = (nowInput || dayjs()).startOf('day');
  const formattedDate = targetDate.format('DD/MM/YYYY');

  // Cho phép check-out trả máy khi now >= targetDate (đã đến ngày hoặc sau ngày sự kiện)
  const arrived = now.isSame(targetDate) || now.isAfter(targetDate);

  return {
    arrived,
    formattedDate,
    errorMessage: arrived
      ? undefined
      : `Chưa đến ngày diễn ra sự kiện! Sự kiện diễn ra vào ngày ${formattedDate}. Chỉ được Check-out trả máy từ ngày sự kiện!`,
  };
}
