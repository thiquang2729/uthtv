import { existsSync, readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { createHash } from 'node:crypto';

const config = JSON.parse(readFileSync('wrangler.json', 'utf8'));
const bucket = config.r2_buckets.find(binding => binding.binding === 'IMAGES');
if (!bucket || bucket.remote || !bucket.bucket_name) throw new Error('Cần cấu hình IMAGES chạy ở chế độ local.');
if (existsSync('.env.r2')) {
  const env = parseEnv(readFileSync('.env.r2', 'utf8'));
  if (!/^[a-f0-9]{32}$/.test(env.CLOUDFLARE_ACCOUNT_ID) ||
      env.R2_ENDPOINT !== 'https://' + env.CLOUDFLARE_ACCOUNT_ID + '.r2.cloudflarestorage.com' ||
      env.CLOUDFLARE_ACCOUNT_ID !== config.account_id ||
      env.R2_BUCKET_NAME !== bucket.bucket_name || env.R2_REGION !== 'auto') {
    throw new Error('Kiểm tra lại tài khoản, endpoint và tên bucket.');
  }
  if (!/^[a-f0-9]{32}$/.test(env.R2_ACCESS_KEY_ID) || !env.CLOUDFLARE_API_TOKEN ||
      createHash('sha256').update(env.CLOUDFLARE_API_TOKEN).digest('hex') !== env.R2_SECRET_ACCESS_KEY) {
    throw new Error('Kiểm tra lại bộ thông tin R2 trong .env.r2.');
  }
  for (const name of ['R2_ACCESS_KEY_ID', 'CLOUDFLARE_API_TOKEN', 'R2_SECRET_ACCESS_KEY']) {
    for (const path of ['wrangler.json', '../client/.env.local', '../client/.env.production', '../client/.env.development.local']) {
      if (existsSync(path) && readFileSync(path, 'utf8').includes(env[name])) {
        throw new Error('Phát hiện thông tin R2 trong cấu hình không phù hợp.');
      }
    }
  }
  console.log('Đã kiểm tra định dạng và đối chiếu thông tin R2 cục bộ.');
}
console.log('Bucket mô phỏng:', bucket.bucket_name, '• Không truy cập Cloudflare.');
