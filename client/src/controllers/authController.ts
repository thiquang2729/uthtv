import {
  supabase,
  getStoredSessionToken,
  setStoredSessionToken,
} from '../core/supabaseClient';
import { AppError, normalizeErrorMessage } from '../core/errors';
import { userRepository } from '../models/repositories/userRepository';
import { isValidZaloUrl, normalizeZaloUrl } from '../utils/zaloLink';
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

  checkSessionStatus: async (
    userId: string,
    currentSessionToken: string
  ): Promise<{
    status: 'ACTIVE' | 'SUPERSEDED' | 'LOCKED' | 'UNKNOWN';
    deviceInfo?: string;
  }> => {
    try {
      const user = await userRepository.findById(userId);
      // Nếu không đọc được hồ sơ do mất mạng tạm thời / đang refresh JWT -> không kick oan
      if (!user) return { status: 'UNKNOWN' };
      if (!user.isActive || !user.active) return { status: 'LOCKED' };
      // Chỉ kết luận bị thay thế khi DB thực sự có session_token khác với phiên hiện tại
      if (user.sessionToken && user.sessionToken !== currentSessionToken) {
        return {
          status: 'SUPERSEDED',
          deviceInfo: user.deviceInfo || 'Thiết bị khác',
        };
      }
      return { status: 'ACTIVE' };
    } catch {
      return { status: 'UNKNOWN' };
    }
  },

  checkActiveSession: async (userId: string, currentSessionToken: string): Promise<boolean> => {
    const res = await authController.checkSessionStatus(userId, currentSessionToken);
    return res.status === 'SUPERSEDED' || res.status === 'LOCKED';
  },

  createSession: async (userId: string, sessionToken: string): Promise<string> => {
    const deviceInfo = authController.getDeviceInfo();
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    await userRepository.initMySession(userId, {
      session_token: sessionToken,
      device_info: deviceInfo,
      user_agent: navigator.userAgent,
      last_activity: new Date().toISOString(),
      session_expires_at: expiresAt,
    });
    return deviceInfo;
  },

  broadcastSessionSuperseded: async (userId: string, newSessionToken: string, newDevice: string): Promise<void> => {
    await new Promise<void>((resolve) => {
      let settled = false;
      const done = (channel?: any) => {
        if (settled) return;
        settled = true;
        clearTimeout(timeoutId);
        if (channel) {
          supabase.removeChannel(channel);
        }
        resolve();
      };

      const timeoutId = window.setTimeout(() => done(channel), 1800);
      let channel: any;
      try {
        const channelName = `uth_session_${userId}`;
        const existing = supabase.getChannels().find(
          (ch) => ch.topic === `realtime:${channelName}` || ch.topic === channelName
        );
        if (existing) {
          supabase.removeChannel(existing);
        }

        channel = supabase.channel(channelName);
        channel.subscribe((status: string) => {
          if (status === 'SUBSCRIBED') {
            channel
              .send({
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
              })
              .finally(() => done(channel));
          } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
            done(channel);
          }
        });
      } catch {
        done(channel);
      }
    });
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

        // Nếu DB chưa có session_token (tài khoản cũ) nhưng JWT hợp lệ, tự cấp mới để đồng bộ single-session
        if (!profile.sessionToken) {
          const newToken = storedToken || crypto.randomUUID();
          await authController.createSession(profile.id, newToken).catch(() => {});
          setStoredSessionToken(newToken);
          return { ...profile, sessionToken: newToken };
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
    try {
      localStorage.removeItem('uth_access_token');
    } catch {
      // ignore storage errors
    }
    // Phát tín hiệu thu hồi phiên cũ ở nền (fire-and-forget) để không làm chậm đăng nhập 1.8s khi Realtime chậm
    void authController
      .broadcastSessionSuperseded(userProfile.id, sessionToken, deviceInfo)
      .catch(() => {});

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

  sendPasswordResetEmail: async (email: string): Promise<boolean> => {
    const cleanEmail = (email || '').trim().toLowerCase();
    if (!cleanEmail) {
      throw new AppError('Vui lòng nhập địa chỉ email tài khoản!', 'AUTH_EMAIL_REQUIRED', 400);
    }

    const redirectUrl = `${window.location.origin}/`;
    const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
      redirectTo: redirectUrl,
    });

    if (error) {
      throw new AppError(normalizeErrorMessage(error, 'Không thể gửi email khôi phục mật khẩu! Vui lòng thử lại sau.'));
    }

    return true;
  },

  resetPasswordWithRecovery: async (newPassword: string): Promise<void> => {
    if (!newPassword || newPassword.length < 6) {
      throw new AppError('Mật khẩu mới phải có tối thiểu 6 ký tự!', 'AUTH_WEAK_PASSWORD', 400);
    }

    const { error } = await supabase.auth.updateUser({
      password: newPassword,
    });

    if (error) {
      throw new AppError(normalizeErrorMessage(error, 'Đặt lại mật khẩu mới thất bại!'));
    }

    // Đăng xuất phiên recovery để người dùng đăng nhập bằng mật khẩu mới
    await supabase.auth.signOut().catch(() => {});
    setStoredSessionToken(null);
  },

  completeFirstLoginOnboarding: async (params: {
    userId: string;
    phone: string;
    bankId?: string | null;
    bankName: string;
    bankNumber: string;
    bankHolder: string;
    zaloUrl: string;
    newPassword: string;
  }): Promise<User> => {
    const cleanPhone = (params.phone || '').trim();
    const cleanBankName = (params.bankName || '').trim();
    const cleanBankNumber = (params.bankNumber || '').trim();
    const cleanBankHolder = (params.bankHolder || '').trim().toUpperCase();
    const cleanZaloUrl = normalizeZaloUrl(params.zaloUrl);
    const newPassword = params.newPassword || '';

    if (!cleanPhone || !/^[0-9+\s.-]{9,15}$/.test(cleanPhone)) {
      throw new AppError('Vui lòng nhập số điện thoại hợp lệ!');
    }
    if (!cleanBankName) {
      throw new AppError('Vui lòng chọn ngân hàng nhận lương!');
    }
    if (!cleanBankNumber) {
      throw new AppError('Vui lòng nhập số tài khoản ngân hàng!');
    }
    if (!cleanBankHolder) {
      throw new AppError('Vui lòng nhập tên chủ tài khoản!');
    }
    if (!cleanZaloUrl || !isValidZaloUrl(params.zaloUrl)) {
      throw new AppError(
        'Vui lòng tải ảnh Mã QR cá nhân Zalo hợp lệ để hệ thống giải mã lấy link!'
      );
    }
    if (newPassword.length < 6) {
      throw new AppError('Mật khẩu mới phải có tối thiểu 6 ký tự!');
    }

    // 1. Lưu thông tin hồ sơ trước (giữ must_complete_onboarding = true cho đến khi đổi mật khẩu xong)
    const profilePayload: Record<string, any> = {
      phone: cleanPhone,
      bank_name: cleanBankName,
      bank_number: cleanBankNumber,
      bank_holder: cleanBankHolder,
      zalo_url: cleanZaloUrl,
    };
    if (params.bankId) {
      profilePayload.bank_id = params.bankId;
    }
    await userRepository.updateProfile(params.userId, profilePayload);

    // 2. Đổi mật khẩu bắt buộc trên Supabase Auth (cho phép retry nếu lần trước đã đổi thành công cùng mật khẩu)
    const { error: pwError } = await supabase.auth.updateUser({
      password: newPassword,
    });

    if (pwError) {
      const pwMsg = String(pwError.message || '').toLowerCase();
      if (!pwMsg.includes('different from the old password') && !pwMsg.includes('same_password')) {
        throw new AppError(normalizeErrorMessage(pwError, 'Không thể cập nhật mật khẩu mới!'));
      }
    }

    // 3. Tắt cờ bắt buộc onboarding
    return userRepository.updateProfile(params.userId, {
      ...profilePayload,
      must_complete_onboarding: false,
    });
  },
};
