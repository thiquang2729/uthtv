import { supabase, supabaseUrl, supabaseAnonKey } from '../../core/supabaseClient';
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

    const { data, error } = await supabase
      .from('users')
      .select('*')
      .eq('is_active', true)
      .order('role', { ascending: true })
      .order('name', { ascending: true });

    if (error) throw error;
    const rows = data || [];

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
    const { data, error } = await supabase
      .from('users')
      .select('*')
      .order('is_active', { ascending: false })
      .order('role', { ascending: true })
      .order('name', { ascending: true });

    if (error) throw error;
    const rows = data || [];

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
      .update({ last_activity: new Date().toISOString() })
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
      p_base_salary: Number(userData.baseSalary) || 0,
      p_bank_name: userData.bankName || null,
      p_bank_number: userData.bankNumber || null,
      p_bank_holder: userData.bankHolder || null,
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

    const response = await fetch(`${supabaseUrl}/functions/v1/create-user`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'apikey': supabaseAnonKey,
        'Authorization': `Bearer ${callerAccessToken}`,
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
          baseSalary: userData.baseSalary || 0,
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
          'Cần chạy file SQL "supabase/database_complete.sql" trong Supabase SQL Editor để đồng bộ cấu trúc cơ sở dữ liệu mới nhất!'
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
