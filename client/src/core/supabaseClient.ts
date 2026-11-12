import { createClient } from '@supabase/supabase-js';

export const SESSION_STORAGE_KEY = 'uth_session_token';

const FALLBACK_SUPABASE_URL = 'https://gyttsftsqxapggejnnel.supabase.co';
const FALLBACK_SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imd5dHRzZnRzcXhhcGdnZWpubmVsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTQxMDgwOTQsImV4cCI6MjEwOTY4NDA5NH0.KPphtb51qLPTXXkF3zJ9LAeKBPy_ew7ZBR3e6fAdWs8';

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL || FALLBACK_SUPABASE_URL).trim();
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY || FALLBACK_SUPABASE_ANON_KEY).trim();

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

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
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
