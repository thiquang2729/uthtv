import { AppError } from './errors';

/**
 * Khóa thao tác sau khi nhân sự đã ấn "Hoàn thành Job".
 * Một phân công (job_assignment) được coi là đã hoàn thành khi status = APPROVED
 * hoặc đã có completed_at (và không bị từ chối).
 */
export const ASSIGNMENT_COMPLETED_LOCK_MESSAGE =
  'Bạn đã ấn Hoàn thành Job này nên không thể thực hiện thêm thao tác nào trong Job!';

export const ASSIGNMENT_COMPLETED_LOCK_CODE = 'JOB_ASSIGNMENT_COMPLETED';

export const isAssignmentCompleted = (
  assignment?: { status?: string | null; completedAt?: string | null } | null
): boolean => {
  if (!assignment) return false;
  const status = String(assignment.status || '').toUpperCase();
  if (status === 'REJECTED') return false;
  return status === 'APPROVED' || status === 'COMPLETED' || Boolean(assignment.completedAt);
};

/**
 * Một nhân sự bị khóa trong Job khi TẤT CẢ phân công còn hiệu lực của họ trong Job đó
 * đều đã hoàn thành (một người có thể đảm nhận nhiều vai trò khác nhau).
 */
export const isUserLockedInJob = (
  assignments: Array<{
    userId?: string;
    status?: string | null;
    completedAt?: string | null;
    isActive?: boolean;
  }> = [],
  userId?: string | null
): boolean => {
  if (!userId) return false;
  const mine = (assignments || []).filter(
    (a) =>
      a.userId === userId &&
      a.isActive !== false &&
      String(a.status || '').toUpperCase() !== 'REJECTED'
  );
  return mine.length > 0 && mine.every((a) => isAssignmentCompleted(a));
};

/**
 * Kiểm tra xem nhân sự có bất kỳ phân công nào trong Job đã hoàn thành chưa.
 * Dùng để chặn mượn / gán thiết bị khi nhân sự đã hoàn thành nhiệm vụ của mình trong Job.
 */
export const isOperatorDoneInJob = (
  assignments: Array<{
    userId?: string;
    status?: string | null;
    completedAt?: string | null;
    isActive?: boolean;
  }> = [],
  userId?: string | null
): boolean => {
  if (!userId) return false;
  const mine = (assignments || []).filter(
    (a) =>
      a.userId === userId &&
      a.isActive !== false &&
      String(a.status || '').toUpperCase() !== 'REJECTED'
  );
  return mine.length > 0 && mine.some((a) => isAssignmentCompleted(a));
};

export const throwAssignmentCompletedLock = (): never => {
  throw new AppError(ASSIGNMENT_COMPLETED_LOCK_MESSAGE, ASSIGNMENT_COMPLETED_LOCK_CODE, 403);
};
