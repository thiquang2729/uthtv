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

if (typeof globalThis.WebSocket === 'undefined') {
  class DummyWebSocket {
    static readonly CONNECTING = 0;
    static readonly OPEN = 1;
    static readonly CLOSING = 2;
    static readonly CLOSED = 3;
    readyState = 3;
    close() {}
    send() {}
    addEventListener() {}
    removeEventListener() {}
  }
  (globalThis as any).WebSocket = DummyWebSocket;
}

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

export const SUPABASE_PAGE_SIZE = 1000;

/** Tập cột tối giản khi join nested user để tránh tải thừa bank_qr_code / session_token */
export const NESTED_USER_SELECT =
  'id, name, email, role, department, phone, zalo_url, avatar_url, is_active';

/**
 * Tự động phân trang theo .range(from, to) để vượt giới hạn mặc định 1.000 dòng của Supabase PostgREST.
 * Khi số bản ghi < 1.000 chỉ phát đúng 1 request duy nhất.
 */
export async function fetchAllSupabasePages<T = any>(
  buildQuery: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: any }>,
  pageSize: number = SUPABASE_PAGE_SIZE,
  maxPages: number = 50
): Promise<T[]> {
  const allRows: T[] = [];
  for (let page = 0; page < maxPages; page++) {
    const from = page * pageSize;
    const to = from + pageSize - 1;
    const { data, error } = await buildQuery(from, to);
    if (error) throw error;
    const batch = data || [];
    allRows.push(...batch);
    if (batch.length < pageSize) break;
  }
  return allRows;
}
