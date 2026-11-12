import { createClient } from '@supabase/supabase-js';

export const SESSION_STORAGE_KEY = 'uth_session_token';

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL || '').trim();
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
  supabaseAnonKey &&
  /^https?:\/\//i.test(supabaseUrl)
);

export const getStoredSessionToken = (): string | null => {
  try {
    return localStorage.getItem(SESSION_STORAGE_KEY);
  } catch {
    return null;
  }
};

export const setStoredSessionToken = (token: string | null): void => {
  try {
    if (token) {
      localStorage.setItem(SESSION_STORAGE_KEY, token);
    } else {
      localStorage.removeItem(SESSION_STORAGE_KEY);
    }
  } catch {

  }
};

export const supabase = createClient(
  isSupabaseConfigured ? supabaseUrl : 'https://placeholder.supabase.co',
  isSupabaseConfigured ? supabaseAnonKey : 'placeholder-anon-key',
  {
  auth: {
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true,
  },
  global: {
    fetch: (input, init) => {
      const headers = new Headers(init?.headers || {});
      const sessionToken = getStoredSessionToken();
      if (sessionToken) {
        headers.set('x-uth-session', sessionToken);
      }
      return fetch(input, { ...init, headers });
    },
  },
});

export { supabaseUrl, supabaseAnonKey };
