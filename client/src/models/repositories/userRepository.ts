import {
  supabase,
  supabaseUrl,
  supabaseAnonKey,
  getStoredSessionToken,
  fetchAllSupabasePages,
} from '../../core/supabaseClient';
import { mapUser } from '../mappers';
import type { User } from '../entities';

export const userRepository = {
  findByEmail: async (email: string): Promise<User | null> => {
    const { data, error } = await supabase
      .from('users')
      .select('*')
      .eq('email', email.trim().toLowerCase())
      .maybeSingle();

    if (error) throw error;
    return data ? mapUser(data) : null;
  },

  findById: async (id: string): Promise<User | null> => {
    const { data, error } = await supabase
      .from('users')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (error) throw error;
    return data ? mapUser(data) : null;
  },

  findAllActive: async (): Promise<User[]> => {
    const rows = await fetchAllSupabasePages((from, to) =>
      supabase
        .from('users')
        .select('*')
        .eq('is_active', true)
        .order('role', { ascending: true })
        .order('name', { ascending: true })
        .range(from, to)
    );

    if (rows.length <= 1) {
      const { data: dirData } = await supabase.rpc('get_user_directory');
      if (Array.isArray(dirData) && dirData.length > rows.length) {
        const selfMap = new Map(rows.map((r) => [r.id, r]));
        return dirData.map((d: any) => mapUser(selfMap.get(d.id) || { ...d, is_active: true }));
      }
    }

    return rows.map(mapUser);
  },

  findAllIncludingInactive: async (): Promise<User[]> => {
    const rows = await fetchAllSupabasePages((from, to) =>
      supabase
        .from('users')
        .select('*')
        .order('is_active', { ascending: false })
        .order('role', { ascending: true })
        .order('name', { ascending: true })
        .range(from, to)
    );

    if (rows.length <= 1) {
      const { data: dirData } = await supabase.rpc('get_user_directory');
      if (Array.isArray(dirData) && dirData.length > rows.length) {
        const selfMap = new Map(rows.map((r) => [r.id, r]));
        return dirData.map((d: any) => mapUser(selfMap.get(d.id) || { ...d, is_active: true }));
      }
    }

    return rows.map(mapUser);
  },

  getDirectoryMap: async (): Promise<Map<string, User>> => {
    const map = new Map<string, User>();
    try {
      const { data: dirData } = await supabase.rpc('get_user_directory');
      if (Array.isArray(dirData)) {
        dirData.forEach((d: any) => {
          map.set(d.id, mapUser({ ...d, is_active: true }));
        });
      }
    } catch {

    }
    return map;
  },

  initMySession: async (
    userId: string,
    payload: {
      session_token: string;
      device_info?: string | null;
      user_agent?: string | null;
      last_activity?: string;
      session_expires_at: string;
    }
  ): Promise<void> => {
    const { error: rpcV2Error } = await supabase.rpc('init_my_session', {
      p_session_token: payload.session_token,
      p_expires_at: payload.session_expires_at,
      p_device_info: payload.device_info ?? null,
      p_user_agent: payload.user_agent ?? null,
    });

    if (!rpcV2Error) {
      return;
    }

    const { error: rpcV1Error } = await supabase.rpc('init_my_session', {
      p_session_token: payload.session_token,
      p_expires_at: payload.session_expires_at,
    });

    if (!rpcV1Error) {
      await supabase
        .from('users')
        .update({
          device_info: payload.device_info ?? null,
          user_agent: payload.user_agent ?? null,
          last_activity: payload.last_activity ?? new Date().toISOString(),
        })
        .eq('id', userId)
        .then(() => undefined, () => undefined);
      return;
    }

    await userRepository.updateSessionFields(userId, payload);
  },

  updateSessionFields: async (
    userId: string,
    payload: {
      session_token: string | null;
      device_info?: string | null;
      user_agent?: string | null;
      last_activity?: string;
      session_expires_at?: string | null;
    }
  ): Promise<void> => {
    const { error } = await supabase
      .from('users')
      .update(payload)
      .eq('id', userId);

    if (error) throw error;
  },

  updateActivityByToken: async (userId: string, sessionToken: string): Promise<void> => {
    const { error } = await supabase
      .from('users')
      .update({
        last_activity: new Date().toISOString(),
        session_expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
      })
      .eq('id', userId)
      .eq('session_token', sessionToken);

    if (error) throw error;
  },

  clearSessionByToken: async (sessionToken: string): Promise<void> => {
    await supabase
      .from('users')
      .update({
        session_token: null,
        session_expires_at: null,
      })
      .eq('session_token', sessionToken);
  },

  createViaEdgeFunction: async (userData: any, callerAccessToken: string): Promise<User> => {
    const { data: rpcData, error: rpcError } = await supabase.rpc('admin_create_user', {
      p_email: userData.email,
      p_password: userData.password,
      p_name: userData.name,
      p_role: userData.role || 'EMPLOYEE',
      p_department: userData.department || 'TECHNICAL',
      p_phone: userData.phone || null,
      p_base_salary: userData.role === 'SUPER_ADMIN' ? 0 : Number(userData.baseSalary) || 0,
      p_bank_name: userData.bankName || null,
      p_bank_number: userData.bankNumber || null,
      p_bank_holder: userData.bankHolder || null,
      p_zalo_url: userData.zaloUrl || null,
    });

    if (!rpcError && rpcData) {
      return mapUser(rpcData);
    }

    if (
      rpcError &&
      rpcError.code !== 'PGRST202' &&
      !String(rpcError.message || '').includes('Could not find the function')
    ) {
      throw new Error(rpcError.message);
    }

    const sessionToken = getStoredSessionToken();
    const response = await fetch(`${supabaseUrl}/functions/v1/create-user`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'apikey': supabaseAnonKey,
        'Authorization': `Bearer ${callerAccessToken}`,
        ...(sessionToken ? { 'x-uth-session': sessionToken } : {}),
      },
      body: JSON.stringify({
        email: userData.email,
        password: userData.password,
        userData: {
          name: userData.name,
          role: userData.role,
          department: userData.department,
          phone: userData.phone,
          zaloUrl: userData.zaloUrl,
          baseSalary: userData.role === 'SUPER_ADMIN' ? 0 : userData.baseSalary || 0,
          bankNumber: userData.bankNumber,
          bankName: userData.bankName,
          bankHolder: userData.bankHolder,
        },
      }),
    });

    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      const rawErr = String(result?.error || '');
      if (rawErr.includes("'active' column")) {
        throw new Error(
          'Cấu trúc bảng users trên Supabase chưa đồng bộ. Vui lòng kiểm tra migration Supabase trước khi tạo tài khoản!'
        );
      }
      throw new Error(rawErr || 'Không thể tạo nhân sự mới');
    }

    return mapUser(result.data);
  },

  updateProfile: async (userId: string, payload: Record<string, any>): Promise<User> => {
    const { data, error } = await supabase
      .from('users')
      .update(payload)
      .eq('id', userId)
      .select()
      .single();

    if (error) throw error;
    return mapUser(data);
  },
};
