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
    let browser = 'Trình duyệt web';
    if (/Edg\//i.test(ua)) browser = 'Microsoft Edge';
    else if (/Chrome\//i.test(ua)) browser = 'Google Chrome';
    else if (/Safari\//i.test(ua) && !/Chrome/i.test(ua)) browser = 'Apple Safari';
    else if (/Firefox\//i.test(ua)) browser = 'Mozilla Firefox';

    let os = 'Thiết bị';
    if (/iPhone/i.test(ua)) os = 'iPhone';
    else if (/iPad/i.test(ua)) os = 'iPad';
    else if (/Android/i.test(ua)) os = 'Android';
    else if (/Windows NT 10.0/i.test(ua)) os = 'Windows 10/11';
    else if (/Windows/i.test(ua)) os = 'Windows PC';
    else if (/Macintosh|Mac OS X/i.test(ua)) os = 'macOS';
    else if (/Linux/i.test(ua)) os = 'Linux';

    return `${browser} (${os})`;
  },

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

  createSession: async (userId: string, sessionToken: string): Promise<string> => {
    const deviceInfo = authController.getDeviceInfo();
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    await userRepository.updateSessionFields(userId, {
      session_token: sessionToken,
      device_info: deviceInfo,
      user_agent: navigator.userAgent,
      last_activity: new Date().toISOString(),
      session_expires_at: expiresAt,
    });
    return deviceInfo;
  },

  broadcastSessionSuperseded: async (userId: string, newSessionToken: string, newDevice: string) => {
    try {
      const channelName = `uth_session_${userId}`;
      const existing = supabase.getChannels().find(
        (ch) => ch.topic === `realtime:${channelName}` || ch.topic === channelName
      );
      if (existing) {
        supabase.removeChannel(existing);
      }

      const channel = supabase.channel(channelName);
      channel.subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          channel.send({
            type: 'broadcast',
            event: 'CONCURRENT_LOGIN_KICK',
            payload: {
              newSessionToken,
              deviceInfo: newDevice,
              loginTime:
                new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) +
                ' ' +
                new Date().toLocaleDateString('vi-VN'),
            },
          }).finally(() => {
            supabase.removeChannel(channel);
          });
        }
      });
    } catch {

    }
  },

  updateSessionActivity: async (sessionToken: string): Promise<void> => {
    try {
      const { data } = await supabase.auth.getUser();
      if (data?.user?.id) {
        await userRepository.updateActivityByToken(data.user.id, sessionToken);
      }
    } catch {

    }
  },

  deleteSession: async (sessionToken: string): Promise<void> => {
    try {
      await userRepository.clearSessionByToken(sessionToken);
    } catch {

    } finally {
      setStoredSessionToken(null);
      await supabase.auth.signOut().catch(() => {});
    }
  },

  restoreSession: async (): Promise<User | null> => {
    try {
      const timeoutPromise = new Promise<null>((resolve) => setTimeout(() => resolve(null), 5000));
      const fetchPromise = (async () => {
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
        if (profile.sessionToken && (!storedToken || profile.sessionToken !== storedToken)) {
          await supabase.auth.signOut().catch(() => {});
          setStoredSessionToken(null);
          return null;
        }

        return profile;
      })();

      return await Promise.race([fetchPromise, timeoutPromise]);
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
      const errMsg = (error?.message || '').toLowerCase();
      if (errMsg.includes('banned') || errMsg.includes('locked')) {
        throw new AppError(
          'Tài khoản của bạn đã bị khóa hoặc ngừng hoạt động! Vui lòng liên hệ Ban Quản Lý.',
          'USER_INACTIVE',
          403
        );
      }
      throw new AppError('Email hoặc mật khẩu không đúng!', 'AUTH_INVALID', 401);
    }

    // Xóa session token cũ ở client trước khi truy vấn hồ sơ để không bị RLS chặn khi DB vẫn còn session_token phiên trước
    setStoredSessionToken(null);

    const userProfile =
      (await userRepository.findById(data.user.id)) ||
      (await userRepository.findByEmail(cleanEmail));

    if (!userProfile) {
      await supabase.auth.signOut().catch(() => {});
      setStoredSessionToken(null);
      throw new AppError('Không tìm thấy hồ sơ nhân sự cho tài khoản này!', 'USER_NOT_FOUND', 404);
    }

    if (!userProfile.isActive || !userProfile.active) {
      await supabase.auth.signOut().catch(() => {});
      setStoredSessionToken(null);
      throw new AppError(
        'Tài khoản của bạn đã bị khóa hoặc ngừng hoạt động! Vui lòng liên hệ Ban Quản Lý.',
        'USER_INACTIVE',
        403
      );
    }

    const sessionToken = crypto.randomUUID();
    const deviceInfo = await authController.createSession(userProfile.id, sessionToken);
    setStoredSessionToken(sessionToken);
    await authController.broadcastSessionSuperseded(userProfile.id, sessionToken, deviceInfo);

    return {
      access_token: sessionToken,
      user: {
        ...userProfile,
        sessionToken,
        deviceInfo,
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
