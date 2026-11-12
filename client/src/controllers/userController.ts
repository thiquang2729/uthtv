import { supabase } from '../core/supabaseClient';
import { AppError, normalizeErrorMessage } from '../core/errors';
import { userRepository } from '../models/repositories/userRepository';
import type { User } from '../models/entities';

export const userController = {
  getUsers: async (): Promise<User[]> => {
    try {
      return await userRepository.findAllActive();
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

    const created = await userRepository.createViaEdgeFunction(userData, callerJwt);
    if (created.id && (userData.bankId || userData.specializationId)) {
      const extraPayload: Record<string, any> = {};
      if (userData.bankId) extraPayload.bank_id = userData.bankId;
      if (userData.specializationId) extraPayload.specialization_id = userData.specializationId;
      await userRepository.updateProfile(created.id, extraPayload).catch(() => {});
    }
    return created;
  },

  updateUser: async (userId: string, updateData: Partial<User>): Promise<User> => {
    const payload: Record<string, any> = {};

    if (updateData.name !== undefined) payload.name = updateData.name;
    if (updateData.phone !== undefined) payload.phone = updateData.phone;
    if (updateData.department !== undefined) payload.department = updateData.department;
    if (updateData.specializationId !== undefined) payload.specialization_id = updateData.specializationId;
    if (updateData.avatarUrl !== undefined) payload.avatar_url = updateData.avatarUrl;
    if (updateData.bankId !== undefined) payload.bank_id = updateData.bankId;
    if (updateData.bankNumber !== undefined) payload.bank_number = updateData.bankNumber;
    if (updateData.bankName !== undefined) payload.bank_name = updateData.bankName;
    if (updateData.bankHolder !== undefined) payload.bank_holder = updateData.bankHolder;
    if (updateData.bankQRCode !== undefined) payload.bank_qr_code = updateData.bankQRCode;
    if (updateData.baseSalary !== undefined) payload.base_salary = updateData.baseSalary;

    return userRepository.updateProfile(userId, payload);
  },
};
