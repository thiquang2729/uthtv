import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { parseEnv } from 'node:util';

const env = parseEnv(readFileSync('../client/.env.local', 'utf8'));
const url = env.VITE_SUPABASE_URL;
const key = env.VITE_SUPABASE_ANON_KEY;
if (!/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url) || !key?.startsWith('sb_publishable_')) {
  throw new Error('Cần URL Supabase và Publishable Key trong client/.env.local');
}
const r2 = existsSync('.env.r2') ? parseEnv(readFileSync('.env.r2', 'utf8')) : {};
const config = {
  ...(r2.CLOUDFLARE_ACCOUNT_ID ? { account_id: r2.CLOUDFLARE_ACCOUNT_ID } : {}),
  name: 'uth-tv-images',
  main: 'worker.js',
  compatibility_date: '2026-06-01',
  workers_dev: true,
  r2_buckets: [{ binding: 'IMAGES', bucket_name: r2.R2_BUCKET_NAME || 'uthtv' }],
  vars: {
    SUPABASE_URL: url,
    SUPABASE_KEY: key,
    ALLOWED_ORIGINS: 'http://localhost:5173,http://127.0.0.1:5173,https://uthtv2026.vercel.app,https://uthtv2026-quang-this-projects.vercel.app,https://uthtv2026-git-master-quang-this-projects.vercel.app',
  },
};
writeFileSync('wrangler.json', JSON.stringify(config, null, 2) + '\n', { flag: 'wx' });
console.log('Đã tạo wrangler.json cho', url);
