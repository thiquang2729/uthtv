import test, { after } from 'node:test';
import { strict as assert } from 'node:assert';
import { Miniflare, Response, convertV4MiniflareOptions } from 'miniflare';

const origin = 'http://localhost:5173';
const id = 'd6b0e754-1cca-41a8-b157-68061c59b17c';
const other = 'd9a28854-4ff7-468e-89fa-c1002c3615ad';
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/aZkAAAAASUVORK5CYII=', 'base64');
const worker = new Miniflare(convertV4MiniflareOptions({
  modules: true,
  scriptPath: 'worker.js',
  compatibilityDate: '2026-06-01',
  r2Buckets: { IMAGES: 'uthtv' },
  bindings: {
    SUPABASE_URL: 'https://test.supabase.co', SUPABASE_KEY: 'test-public-key',
    ALLOWED_ORIGINS: origin,
  },
  async outboundService(req) {
    const auth = req.headers.get('authorization');
    if (req.headers.get('apikey') !== 'test-public-key' || req.headers.get('x-uth-session') !== 'valid') {
      return Response.json(null, { status: 401 });
    }
    if (req.url === 'https://test.supabase.co/rest/v1/rpc/current_app_role' && req.method === 'POST') {
      return Response.json(auth === 'Bearer expired' ? null : auth === 'Bearer admin' ? 'ADMIN' : 'EMPLOYEE');
    }
    if (req.url === 'https://test.supabase.co/auth/v1/user') return Response.json({ id: auth === 'Bearer me' ? id : other });
    return new Response(null, { status: 404 });
  },
}));
after(() => worker.dispose());

function send(path, method = 'GET', who = 'me', body, extra = {}) {
  return worker.dispatchFetch('http://localhost:8787' + path, {
    method, body, headers: {
      origin, authorization: 'Bearer ' + who, 'x-uth-session': 'valid', 'content-type': 'image/png', ...extra,
    },
  });
}

for (const kind of ['proof', 'feedback', 'avatar', 'qr']) {
  test('R2 round trip and permissions: ' + kind, async () => {
    const post = await send('/images/' + kind, 'POST', 'me', png);
    assert.equal(post.status, 201, post.status === 201 ? '' : await post.text());
    const { path } = await post.json();
    assert.ok(path.startsWith('/images/' + kind + '/' + id + '/'));
    const saved = await send(path);
    assert.equal(saved.headers.get('content-type'), 'image/png');
    assert.equal(saved.headers.get('cache-control'), 'private, no-store');
    assert.deepEqual(Buffer.from(await saved.arrayBuffer()), png);
    assert.equal((await send(path, 'GET', 'colleague')).status, kind === 'avatar' ? 200 : 403);
    assert.equal((await send(path, 'GET', 'admin')).status, 200);
    assert.equal((await send(path, 'DELETE', 'colleague')).status, 405);
    assert.equal((await send(path, 'DELETE')).status, kind === 'proof' ? 405 : 204);
    assert.equal((await send(path)).status, kind === 'proof' ? 200 : 404);
  });
}

test('CORS and authentication', async () => {
  const path = '/images/qr';
  const preflight = await send(path, 'OPTIONS');
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers.get('access-control-allow-origin'), origin);
  assert.equal((await send(path, 'POST', 'me', png, { origin: 'https://unknown.test' })).status, 403);
  assert.equal((await send(path, 'POST', 'expired', png)).status, 401);
  assert.equal((await send(path, 'POST', 'me', png, { 'x-uth-session': 'old' })).status, 401);
  assert.equal((await send(path, 'POST', 'me', png, { authorization: '' })).status, 401);
});

test('Reject invalid bytes, unsupported routes, wrong MIME type and oversized files', async () => {
  assert.equal((await send('/images/avatar', 'POST', 'me', '<svg/>')).status, 415);
  assert.equal((await send('/images/qr', 'POST', 'me', png, { 'content-type': 'image/jpeg' })).status, 415);
  assert.equal((await send('/images/documents', 'POST', 'me', png)).status, 404);
  assert.equal((await send('/images/feedback', 'POST', 'me', Buffer.alloc(5 * 1024 * 1024 + 1))).status, 413);
});
