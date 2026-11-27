export class AppError extends Error {
  public readonly code: string;
  public readonly status: number;

  constructor(message: string, code: string = 'APP_ERROR', status: number = 400) {
    super(message);
    this.name = 'AppError';
    this.code = code;
    this.status = status;
  }
}

export const normalizeErrorMessage = (error: unknown, fallback = 'Đã xảy ra lỗi, vui lòng thử lại!'): string => {
  if (!error) return fallback;
  if (error instanceof AppError) return error.message;
  if (error instanceof Error) {
    const msg = error.message || '';
    if (msg.includes('idx_unique_active_device_borrowed') || msg.includes('device_assignments_unique_job_device')) {
      return 'Thiết bị này đang được bàn giao cho thành viên khác. Một thiết bị chỉ phân cho 1 người tại một thời điểm!';
    }
    if (msg.includes('idx_jobs_unique') || msg.includes('JOB_ALREADY_EXISTS')) {
      return 'Job này đã được tạo vào ngày này trên hệ thống! Vui lòng không tạo trùng lặp.';
    }
    if (msg.includes('42501') || msg.includes('row-level security')) {
      return 'Bạn không có quyền thực hiện thao tác này!';
    }
    return msg || fallback;
  }
  if (typeof error === 'string') return error;
  return fallback;
};
