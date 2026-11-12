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
    // Admin gets full rows from users; regular employees fall back to own profile + directory RPC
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
      // ignore if RPC not installed yet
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
          baseSalary: userData.baseSalary || 0,
          bankNumber: userData.bankNumber,
          bankName: userData.bankName,
          bankHolder: userData.bankHolder,
        },
      }),
    });

    const result = await response.json();
    if (!response.ok) {
      throw new Error(result.error || 'Không thể tạo nhân sự mới');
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
