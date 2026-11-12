import {
  supabase,
  getStoredSessionToken,
  setStoredSessionToken,
} from '../core/supabaseClient';
import { AppError, normalizeErrorMessage } from '../core/errors';
import { userRepository } from '../models/repositories/userRepository';
import type { User } from '../models/entities';

export const authController = {
  getDeviceInfo: (): string => {
    const ua = navigator.userAgent;
    if (/Mobile|Android|iPhone|iPad/i.test(ua)) {
      if (/iPhone/i.test(ua)) return 'iPhone';
      if (/iPad/i.test(ua)) return 'iPad';
      if (/Android/i.test(ua)) return 'Android';
      return 'Mobile';
    }
    if (/Windows/i.test(ua)) return 'Windows PC';
    if (/Mac/i.test(ua)) return 'Mac';
    if (/Linux/i.test(ua)) return 'Linux';
    return 'Desktop';
  },

  /**
   * Kiểm tra xem tài khoản có đang bị thiết bị khác chiếm quyền đăng nhập không
   * (Dựa trên cột session_token đã gộp trực tiếp vào bảng users).
   */
  checkActiveSession: async (userId: string, currentSessionToken: string): Promise<boolean> => {
    try {
      const user = await userRepository.findById(userId);
      if (!user || !user.isActive) return true;
      if (user.sessionToken && user.sessionToken !== currentSessionToken) {
        return true;
      }
      return false;
    } catch {
      return false;
    }
  },

  createSession: async (userId: string, sessionToken: string): Promise<void> => {
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    await userRepository.updateSessionFields(userId, {
      session_token: sessionToken,
      device_info: authController.getDeviceInfo(),
      user_agent: navigator.userAgent,
      last_activity: new Date().toISOString(),
      session_expires_at: expiresAt,
    });
  },

  updateSessionActivity: async (sessionToken: string): Promise<void> => {
    try {
      const { data } = await supabase.auth.getUser();
      if (data?.user?.id) {
        await userRepository.updateActivityByToken(data.user.id, sessionToken);
      }
    } catch {
      // ignore background ping errors
    }
  },

  deleteSession: async (sessionToken: string): Promise<void> => {
    try {
      await userRepository.clearSessionByToken(sessionToken);
    } catch {
      // ignore
    } finally {
      setStoredSessionToken(null);
      await supabase.auth.signOut().catch(() => {});
    }
  },

  restoreSession: async (): Promise<User | null> => {
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      if (!sessionData?.session?.user) {
        return null;
      }

      const authUser = sessionData.session.user;
      const profile = await userRepository.findById(authUser.id);
      if (!profile || !profile.isActive) {
        await supabase.auth.signOut().catch(() => {});
        setStoredSessionToken(null);
        return null;
      }

      const storedToken = getStoredSessionToken();
      if (profile.sessionToken && storedToken && profile.sessionToken !== storedToken) {
        await supabase.auth.signOut().catch(() => {});
        setStoredSessionToken(null);
        return null;
      }

      if (!storedToken && profile.sessionToken) {
        setStoredSessionToken(profile.sessionToken);
      }

      return profile;
    } catch {
      return null;
    }
  },

  login: async (email: string, password: string) => {
    const cleanEmail = email.trim().toLowerCase();
    const { data, error } = await supabase.auth.signInWithPassword({
      email: cleanEmail,
      password,
    });

    if (error || !data.user) {
      throw new AppError('Email hoặc mật khẩu không đúng!', 'AUTH_INVALID', 401);
    }

    const sessionToken = crypto.randomUUID();
    setStoredSessionToken(sessionToken);

    const userProfile =
      (await userRepository.findById(data.user.id)) ||
      (await userRepository.findByEmail(cleanEmail));

    if (!userProfile) {
      await supabase.auth.signOut().catch(() => {});
      setStoredSessionToken(null);
      throw new AppError('Không tìm thấy hồ sơ nhân sự cho tài khoản này!', 'USER_NOT_FOUND', 404);
    }

    if (!userProfile.isActive) {
      await supabase.auth.signOut().catch(() => {});
      setStoredSessionToken(null);
      throw new AppError('Tài khoản của bạn đã bị khóa!', 'USER_INACTIVE', 403);
    }

    await authController.createSession(userProfile.id, sessionToken);

    return {
      access_token: sessionToken,
      user: {
        ...userProfile,
        sessionToken,
      },
    };
  },

  changePassword: async (currentPassword: string, newPassword: string) => {
    if (!newPassword || newPassword.length < 6) {
      throw new AppError('Mật khẩu mới phải có ít nhất 6 ký tự!');
    }

    const { data: { user } } = await supabase.auth.getUser();
    if (!user?.email) {
      throw new AppError('Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại!');
    }

    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: user.email,
      password: currentPassword,
    });

    if (signInError) {
      throw new AppError('Mật khẩu hiện tại không đúng!');
    }

    const { data, error } = await supabase.auth.updateUser({
      password: newPassword,
    });

    if (error) {
      throw new AppError(normalizeErrorMessage(error, 'Đổi mật khẩu thất bại!'));
    }

    return data;
  },
};
