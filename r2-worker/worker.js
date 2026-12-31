const uuid = '[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}';
const route = new RegExp('^/images/(proof|feedback|avatar|qr)(?:/(' + uuid + ')/(' + uuid + ')\\.(jpg|png|gif|webp))?$');
const mime = { jpg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp' };

function detectImage(bytes) {
  const head = String.fromCharCode(...bytes.subarray(0, 12));
  if (head.startsWith('\xff\xd8\xff')) return 'jpg';
  if (head.startsWith('\x89PNG\r\n\x1a\n')) return 'png';
  if (/^GIF8[79]a/.test(head)) return 'gif';
  if (head.startsWith('RIFF') && head.slice(8) === 'WEBP') return 'webp';
}

async function authenticate(request, env) {
  const authorization = request.headers.get('authorization') || '';
  const session = request.headers.get('x-uth-session');
  if (!/^Bearer [\w.-]+$/.test(authorization) || !session) return null;
  const headers = { authorization, apikey: env.SUPABASE_KEY, 'x-uth-session': session };
  // Supabase verifies the JWT. The RPC also checks the active UTH session and expiry.
  const response = await fetch(env.SUPABASE_URL + '/rest/v1/rpc/current_app_role', {
    method: 'POST', headers: { ...headers, 'content-type': 'application/json' },
    body: '{}', redirect: 'manual',
  });
  if (!response.ok) return null;
  const role = await response.json();
  if (!['ADMIN', 'SUPER_ADMIN', 'EMPLOYEE'].includes(role)) return null;
  const user = await fetch(env.SUPABASE_URL + '/auth/v1/user', { headers, redirect: 'manual' });
  if (!user.ok) return null;
  const { id } = await user.json();
  if (!new RegExp('^' + uuid + '$').test(id)) return null;
  return { id, admin: role === 'ADMIN' || role === 'SUPER_ADMIN' };
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('origin');
    if (!origin || !env.ALLOWED_ORIGINS.split(',').map(s => s.trim()).includes(origin)) {
      return new Response(null, { status: 403 });
    }
    const headers = {
      'access-control-allow-origin': origin,
      'access-control-allow-methods': 'GET, POST, DELETE, OPTIONS',
      'access-control-allow-headers': 'authorization, content-type, x-uth-session',
      'access-control-max-age': '600',
      'cache-control': 'private, no-store',
      'x-content-type-options': 'nosniff',
      'content-security-policy': "default-src 'none'; sandbox",
      vary: 'Origin',
    };
    const reply = (status, message) => new Response(message, { status, headers });
    if (request.method === 'OPTIONS') return reply(204);
    const url = new URL(request.url);
    const match = route.exec(url.pathname);
    if (!match || url.search) return reply(404);
    const [, kind, owner, , ext] = match;
    const key = url.pathname.slice(1);
    try {
      const user = await authenticate(request, env);
      if (!user) return reply(401, 'Phiên đăng nhập không hợp lệ. Hãy đăng nhập lại.');
      if (request.method === 'POST' && !owner) {
        const length = Number(request.headers.get('content-length'));
        if (!length) return reply(411, 'Ảnh trống hoặc thiếu dung lượng.');
        if (length > 5 * 1024 * 1024) return reply(413, 'Ảnh vượt quá 5 MB.');
        const bytes = new Uint8Array(await request.arrayBuffer());
        const type = detectImage(bytes);
        if (!type || mime[type] !== request.headers.get('content-type') || bytes.length !== length) {
          return reply(415, 'Chỉ nhận ảnh JPEG, PNG, GIF hoặc WebP hợp lệ.');
        }
        const path = key + '/' + user.id + '/' + crypto.randomUUID() + '.' + type;
        await env.IMAGES.put(path, bytes, { httpMetadata: { contentType: mime[type] } });
        return Response.json({ path: '/' + path }, { status: 201, headers });
      }
      if (request.method === 'GET' && owner) {
        if (owner !== user.id && !user.admin && kind !== 'avatar') return reply(403);
        const image = await env.IMAGES.get(key);
        if (!image) return reply(404);
        return new Response(image.body, { headers: { ...headers, 'content-type': mime[ext] } });
      }
      // Only clean up recent, failed profile or feedback submissions.
      if (request.method === 'DELETE' && owner === user.id && kind !== 'proof') {
        const object = await env.IMAGES.head(key);
        if (!object) return reply(204);
        if (Date.now() - object.uploaded.getTime() > 15 * 60 * 1000) return reply(403);
        await env.IMAGES.delete(key);
        return reply(204);
      }
      return reply(405);
    } catch {
      return reply(502, 'Không thể kết nối dịch vụ lưu ảnh. Hãy thử lại.');
    }
  },
};
