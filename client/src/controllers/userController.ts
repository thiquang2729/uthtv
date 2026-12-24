import { supabase } from '../core/supabaseClient';
import { AppError, normalizeErrorMessage } from '../core/errors';
import { userRepository } from '../models/repositories/userRepository';
import { authController } from './authController';
import { isValidZaloUrl, normalizeZaloUrl } from '../utils/zaloLink';
import type { User } from '../models/entities';

export const userController = {
  getUsers: async (includeInactive: boolean = true): Promise<User[]> => {
    try {
      return includeInactive
        ? await userRepository.findAllIncludingInactive()
        : await userRepository.findAllActive();
    } catch (error) {
      throw new AppError(normalizeErrorMessage(error, 'Không thể tải danh sách nhân sự!'));
    }
  },

  createUser: async (userData: {
    email: string;
    password?: string;
    name: string;
    role: string;
    department: string;
    specializationId?: string | null;
    phone?: string | null;
    zaloUrl?: string | null;
    bankId?: string | null;
    bankName?: string | null;
    bankNumber?: string | null;
    bankHolder?: string | null;
    baseSalary?: number;
  }): Promise<User> => {
    const { data: sessionData } = await supabase.auth.getSession();
    const callerJwt = sessionData?.session?.access_token;

    if (!callerJwt) {
      throw new AppError('Phiên đăng nhập không hợp lệ, vui lòng đăng nhập lại!', 'UNAUTHORIZED', 401);
    }

    if (!userData.password || userData.password.length < 6) {
      throw new AppError('Mật khẩu nhân sự phải có ít nhất 6 ký tự!');
    }

    if (userData.zaloUrl && !isValidZaloUrl(userData.zaloUrl)) {
      throw new AppError('Liên kết Zalo không hợp lệ (chỉ chấp nhận zalo.me / zalo.vn / qr.zalo.me)!', 'INVALID_ZALO_URL', 400);
    }
    const cleanZalo = userData.zaloUrl ? normalizeZaloUrl(userData.zaloUrl) : null;
    const created = await userRepository.createViaEdgeFunction(
      { ...userData, zaloUrl: cleanZalo },
      callerJwt
    );

    if (created.id) {
      const extraPayload: Record<string, any> = {};
      if (userData.bankId && !created.bankId) extraPayload.bank_id = userData.bankId;
      if (userData.specializationId && !created.specializationId) {
        extraPayload.specialization_id = userData.specializationId;
      }
      if (cleanZalo && !created.zaloUrl) {
        extraPayload.zalo_url = cleanZalo;
      }
      if ((userData.role || 'EMPLOYEE') === 'EMPLOYEE' && !created.mustCompleteOnboarding) {
        extraPayload.must_complete_onboarding = true;
      }
      if (Object.keys(extraPayload).length > 0) {
        const synced = await userRepository.updateProfile(created.id, extraPayload).catch(() => null);
        if (synced) return synced;
      }
    }
    return created;
  },

  updateUser: async (userId: string, updateData: Partial<User>): Promise<User> => {
    const payload: Record<string, any> = {};

    if (updateData.name !== undefined) payload.name = updateData.name;
    if (updateData.phone !== undefined) payload.phone = updateData.phone;
    if (updateData.zaloUrl !== undefined) {
      if (updateData.zaloUrl && !isValidZaloUrl(updateData.zaloUrl)) {
        throw new AppError('Liên kết Zalo không hợp lệ (chỉ chấp nhận zalo.me / zalo.vn / qr.zalo.me)!', 'INVALID_ZALO_URL', 400);
      }
      payload.zalo_url = updateData.zaloUrl ? normalizeZaloUrl(updateData.zaloUrl) : null;
    }
    if (updateData.mustCompleteOnboarding !== undefined) {
      payload.must_complete_onboarding = updateData.mustCompleteOnboarding;
    }
    if (updateData.role !== undefined) payload.role = updateData.role;
    if (updateData.department !== undefined) payload.department = updateData.department;
    if (updateData.specializationId !== undefined) payload.specialization_id = updateData.specializationId;
    if (updateData.avatarUrl !== undefined) payload.avatar_url = updateData.avatarUrl;
    if (updateData.bankId !== undefined) payload.bank_id = updateData.bankId;
    if (updateData.bankNumber !== undefined) payload.bank_number = updateData.bankNumber;
    if (updateData.bankName !== undefined) payload.bank_name = updateData.bankName;
    if (updateData.bankHolder !== undefined) payload.bank_holder = updateData.bankHolder;
    if (updateData.bankQRCode !== undefined) payload.bank_qr_code = updateData.bankQRCode;
    if (updateData.baseSalary !== undefined) payload.base_salary = updateData.baseSalary;
    if (updateData.isActive !== undefined) {
      payload.is_active = updateData.isActive;
      payload.active = updateData.isActive;
      if (!updateData.isActive) {
        payload.session_token = null;
        payload.session_expires_at = null;
      }
    } else if (updateData.active !== undefined) {
      payload.is_active = updateData.active;
      payload.active = updateData.active;
      if (!updateData.active) {
        payload.session_token = null;
        payload.session_expires_at = null;
      }
    }

    const updated = await userRepository.updateProfile(userId, payload);
    if (payload.is_active === false) {
      authController
        .broadcastSessionSuperseded(userId, 'ACCOUNT_LOCKED', 'Quản trị viên đã khóa tài khoản')
        .catch(() => {});
    }
    return updated;
  },

  setUserActiveStatus: async (userId: string, isActive: boolean): Promise<User> => {
    const payload: Record<string, any> = {
      is_active: isActive,
      active: isActive,
    };
    if (!isActive) {
      payload.session_token = null;
      payload.session_expires_at = null;
    }
    const updated = await userRepository.updateProfile(userId, payload);
    if (!isActive) {
      authController
        .broadcastSessionSuperseded(userId, 'ACCOUNT_LOCKED', 'Quản trị viên đã khóa tài khoản')
        .catch(() => {});
    }
    return updated;
  },
};

/**
 * Tách chuỗi departments thành mảng danh sách các khối chuyên môn: ['TECHNICAL', 'CONTENT']
 */
export const parseUserDepartments = (dept?: string | string[] | null): string[] => {
  if (!dept) return ['TECHNICAL'];
  if (Array.isArray(dept)) {
    return dept.map((d) => String(d).trim().toUpperCase()).filter(Boolean);
  }
  return String(dept)
    .split(',')
    .map((d) => d.trim().toUpperCase())
    .filter(Boolean);
};

/**
 * Kiểm tra xem người dùng có chuyên môn / khối mục tiêu hay không
 */
export const userHasDepartment = (userDept?: string | string[] | null, targetDept?: string | null): boolean => {
  if (!targetDept || targetDept === 'ALL') return true;
  const depts = parseUserDepartments(userDept);
  if (depts.includes('ALL')) return true;
  return depts.includes(targetDept.trim().toUpperCase());
};

/**
 * Định dạng nhãn hiển thị đầy đủ các khối chuyên môn của nhân sự
 */
export const formatUserDepartmentsLabel = (dept?: string | string[] | null): string => {
  const depts = parseUserDepartments(dept);
  if (depts.length === 0) return 'Đa nhiệm / Tổng hợp';
  const labels: Record<string, string> = {
    TECHNICAL: 'Kỹ Thuật',
    CONTENT: 'Biên Tập',
    LOGISTICS: 'Hậu Cần',
    ALL: 'Toàn Đội',
  };
  return depts.map((d) => labels[d] || d).join(' · ');
};

const FILTERABLE_JOB_DEPARTMENTS = new Set(['TECHNICAL', 'CONTENT', 'LOGISTICS']);

/**
 * Xác định tab lọc ban mặc định khi mở màn hình Lịch Job (DailyJobs):
 * - ADMIN thuộc ban cụ thể: mặc định chọn sẵn ban chính đầu tiên của mình (vẫn chuyển sang 'ALL' hoặc ban khác được).
 * - SUPER_ADMIN, ADMIN có department = 'ALL'/rỗng, hoặc vai trò khác: mặc định 'ALL'.
 */
export const resolveDefaultJobsDeptFilter = (
  role?: string | null,
  department?: string | string[] | null
): string => {
  if (role !== 'ADMIN') return 'ALL';
  if (!department) return 'ALL';
  if (typeof department === 'string' && !department.trim()) return 'ALL';
  if (Array.isArray(department) && department.length === 0) return 'ALL';

  const depts = parseUserDepartments(department);
  if (depts.includes('ALL')) return 'ALL';

  const primary = depts.find((d) => FILTERABLE_JOB_DEPARTMENTS.has(d));
  return primary || 'ALL';
};
