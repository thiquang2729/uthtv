import { getStoredSessionToken, supabase } from '../core/supabaseClient';

type Kind = 'proof' | 'feedback' | 'avatar' | 'qr';
const endpoint = (import.meta.env.VITE_R2_WORKER_URL || '').trim().replace(/\/+$/, '');
export const r2Enabled = Boolean(endpoint);

function trustedOrigin() {
  if (!endpoint) return '';
  const parsed = new URL(endpoint);
  if (parsed.origin !== endpoint || (parsed.protocol !== 'https:' &&
      !/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(endpoint))) {
    throw new Error('Địa chỉ Worker R2 chưa hợp lệ.');
  }
  return endpoint;
}

// Strictly match our Worker before attaching credentials. Never follow redirects.
export function isR2Image(url?: string | null): url is string {
  return Boolean(endpoint && url?.startsWith(endpoint + '/') &&
    /^\/images\/(proof|feedback|avatar|qr)\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.(jpg|webp|gif|png)$/.test(url.slice(endpoint.length)));
}

async function request(path: string, method: 'GET' | 'POST' | 'DELETE', file?: File) {
  const origin = trustedOrigin();
  if (!origin) throw new Error('Chưa cấu hình dịch vụ ảnh R2.');
  const { data } = await supabase.auth.getSession();
  const session = getStoredSessionToken();
  if (!data.session?.access_token || !session) throw new Error('Hãy đăng nhập lại để truy cập ảnh.');
  const response = await fetch(origin + path, {
    method, redirect: 'error', credentials: 'omit', body: file,
    headers: {
      Authorization: 'Bearer ' + data.session.access_token,
      'x-uth-session': session,
      ...(file ? { 'Content-Type': file.type } : {}),
    },
  });
  if (!response.ok) {
    const message = response.status === 401 ? 'Phiên đăng nhập đã hết hạn.' :
      response.status === 403 ? 'Bạn không có quyền truy cập ảnh này.' :
      'Không thể ' + (method === 'POST' ? 'lưu' : 'truy cập') + ' ảnh trên R2 (' + response.status + ').';
    throw new Error(message);
  }
  return response;
}

export async function uploadR2Image(kind: Kind, file: File): Promise<string> {
  if (!/^image\/(jpeg|png|gif|webp)$/.test(file.type)) throw new Error('Hãy chọn ảnh JPG, PNG, GIF hoặc WebP.');
  if (!file.size || file.size > 5 * 1024 * 1024) throw new Error('Ảnh phải có dung lượng từ 1 byte đến 5 MB.');
  const response = await request('/images/' + kind, 'POST', file);
  const { path } = await response.json();
  const url = endpoint + path;
  if (!isR2Image(url) || !path.startsWith('/images/' + kind + '/')) throw new Error('Đường dẫn ảnh R2 không hợp lệ.');
  return url;
}

export async function discardR2Images(urls: string[]) {
  await Promise.allSettled(urls.filter(isR2Image).map(url => request(url.slice(endpoint.length), 'DELETE')));
}

export async function readR2Image(url: string) {
  if (!isR2Image(url)) throw new Error('Địa chỉ ảnh không hợp lệ.');
  const response = await request(url.slice(endpoint.length), 'GET');
  if (!/^image\/(jpeg|png|gif|webp)$/.test(response.headers.get('content-type') || '')) {
    throw new Error('Định dạng ảnh không hợp lệ.');
  }
  return response.blob();
}

export function imageLink(url: string) {
  return isR2Image(url) ? '/?uth-image=' + encodeURIComponent(url) : url;
}
