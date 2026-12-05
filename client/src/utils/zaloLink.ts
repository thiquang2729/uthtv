import jsQR from 'jsqr';

/**
 * Chuẩn hóa link trang cá nhân Zalo về URL mở trực tiếp ứng dụng Zalo (https://...)
 */
export function normalizeZaloUrl(raw?: string | null): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';

  // Trường hợp số điện thoại Việt Nam (tương thích dữ liệu cũ nếu có)
  const digitsCandidate = trimmed.replace(/[\s.-]/g, '');
  if (/^(\+84|84)\d{8,10}$/.test(digitsCandidate)) {
    const localPhone = '0' + digitsCandidate.replace(/^(\+84|84)/, '');
    return `https://zalo.me/${localPhone}`;
  }
  if (/^0\d{8,10}$/.test(digitsCandidate)) {
    return `https://zalo.me/${digitsCandidate}`;
  }

  // Trường hợp giao thức zalo://
  if (/^zalo:\/\//i.test(trimmed)) {
    return trimmed;
  }

  // Trường hợp thiếu https:// ở đầu (VD: zalo.me/..., zaloapp.com/qr/p/...)
  if (/^(www\.)?(zalo\.me|zaloapp\.com|chat\.zalo\.me|qr\.zalo\.me|zalo\.vn)\//i.test(trimmed)) {
    return `https://${trimmed.replace(/^www\./i, '')}`;
  }

  // Trường hợp đã có http:// hoặc https://
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed.replace(/^http:\/\//i, 'https://');
  }

  return '';
}

export function isValidZaloUrl(raw?: string | null): boolean {
  const normalized = normalizeZaloUrl(raw);
  if (!normalized) return false;
  if (/^zalo:\/\/\S+/i.test(normalized)) return true;

  try {
    const url = new URL(normalized);
    const host = url.hostname.toLowerCase().replace(/^www\./, '');
    const isZaloDomain =
      host === 'zalo.me' ||
      host.endsWith('.zalo.me') ||
      host === 'zaloapp.com' ||
      host.endsWith('.zaloapp.com') ||
      host === 'zalo.vn' ||
      host.endsWith('.zalo.vn');
    return isZaloDomain && url.pathname.length > 1;
  } catch {
    return false;
  }
}

export function buildZaloPhoneUrl(phone?: string | null): string | null {
  const digits = (phone || '').trim().replace(/[\s.()-]/g, '');
  if (!digits) return null;
  if (/^(\+84|84)\d{8,10}$/.test(digits)) {
    const localPhone = '0' + digits.replace(/^(\+84|84)/, '');
    return `https://zalo.me/${localPhone}`;
  }
  if (/^0\d{8,10}$/.test(digits)) {
    return `https://zalo.me/${digits}`;
  }
  return null;
}

export function isZaloQrOnlyUrl(url?: string | null): boolean {
  const normalized = normalizeZaloUrl(url);
  if (!normalized) return false;
  try {
    const parsed = new URL(normalized);
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    const path = parsed.pathname.toLowerCase();
    return (
      (host === 'zaloapp.com' && path.startsWith('/qr/')) ||
      host === 'qr.zalo.me'
    );
  } catch {
    return false;
  }
}

export function isMobileUserAgent(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
    navigator.userAgent || ''
  );
}

/**
 * Lấy URL mở Zalo tối ưu theo thiết bị:
 * - Trên máy tính (Desktop/PC): ưu tiên `https://zalo.me/<SĐT>` để trình duyệt tự gọi mở ứng dụng Zalo PC
 *   (vì link QR `zaloapp.com/qr/p/...` chỉ dùng trên điện thoại, mở trên PC chỉ hiện trang web quét QR).
 * - Trên điện thoại (Mobile): ưu tiên link QR `zaloapp.com/qr/p/...` để mở thẳng trang cá nhân trong app Zalo.
 */
export function getZaloOpenUrl(
  raw?: string | null,
  phone?: string | null,
  options?: { preferDesktop?: boolean }
): string | null {
  const normalizedUrl = isValidZaloUrl(raw) ? normalizeZaloUrl(raw) : '';
  const phoneUrl = buildZaloPhoneUrl(phone);
  const isDesktop = options?.preferDesktop ?? !isMobileUserAgent();

  if (isDesktop) {
    // Nếu link đã là zalo.me/... hoặc zalo://... (không phải link QR chỉ dành cho mobile) thì dùng trực tiếp
    if (normalizedUrl && !isZaloQrOnlyUrl(normalizedUrl)) {
      return normalizedUrl;
    }
    // Trên máy tính: ưu tiên mở qua https://zalo.me/<SĐT> để kích hoạt Zalo PC
    if (phoneUrl) {
      return phoneUrl;
    }
    return normalizedUrl || null;
  }

  // Trên điện thoại: ưu tiên link QR Zalo (mở được kể cả khi ẩn tìm kiếm SĐT), fallback sang SĐT
  return normalizedUrl || phoneUrl || null;
}

interface CropRegion {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
}

function renderRegionToCanvas(
  img: HTMLImageElement,
  region: CropRegion,
  maxDimension: number,
  highContrast: boolean = false
): HTMLCanvasElement | null {
  const canvas = document.createElement('canvas');
  let width = Math.max(1, Math.round(region.sw));
  let height = Math.max(1, Math.round(region.sh));

  if (width > maxDimension || height > maxDimension) {
    const scale = Math.min(maxDimension / width, maxDimension / height);
    width = Math.max(1, Math.round(width * scale));
    height = Math.max(1, Math.round(height * scale));
  }

  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, region.sx, region.sy, region.sw, region.sh, 0, 0, width, height);

  if (highContrast) {
    const imgData = ctx.getImageData(0, 0, width, height);
    const data = imgData.data;
    for (let i = 0; i < data.length; i += 4) {
      const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      const v = lum < 145 ? 0 : 255;
      data[i] = v;
      data[i + 1] = v;
      data[i + 2] = v;
      data[i + 3] = 255;
    }
    ctx.putImageData(imgData, 0, 0);
  }

  return canvas;
}

function tryJsQrOnCanvas(canvas: HTMLCanvasElement | null): string | null {
  if (!canvas) return null;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const code = jsQR(imageData.data, imageData.width, imageData.height, {
    inversionAttempts: 'attemptBoth',
  });
  return code?.data?.trim() || null;
}

async function tryNativeBarcodeDetector(
  source: ImageBitmapSource
): Promise<string | null> {
  const GlobalBarcodeDetector = (globalThis as any).BarcodeDetector;
  if (typeof GlobalBarcodeDetector !== 'function') return null;

  try {
    const detector = new GlobalBarcodeDetector({ formats: ['qr_code'] });
    const results = await detector.detect(source);
    if (Array.isArray(results) && results.length > 0) {
      const found = results.find((r: any) => typeof r?.rawValue === 'string' && r.rawValue.trim());
      if (found) return found.rawValue.trim();
    }
  } catch {
    // Bỏ qua và chuyển sang giải mã bằng jsQR
  }
  return null;
}

/**
 * Giải mã ảnh QR Zalo cá nhân ngay trên trình duyệt (không tải ảnh lên server, không lưu ảnh).
 * Trả về chuỗi URL Zalo đã chuẩn hóa.
 */
export async function decodeZaloQrFromImageFile(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Vui lòng chọn tệp hình ảnh hợp lệ (JPG, PNG, WEBP)!');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Không thể đọc tệp hình ảnh này!'));
      el.src = objectUrl;
    });

    const w = img.naturalWidth || img.width;
    const h = img.naturalHeight || img.height;
    if (!w || !h) {
      throw new Error('Hình ảnh không hợp lệ!');
    }

    // Các vùng cắt ưu tiên (toàn ảnh, vùng trung tâm ảnh chụp màn hình điện thoại, vùng vuông giữa)
    const minSide = Math.min(w, h);
    const regions: CropRegion[] = [
      { sx: 0, sy: 0, sw: w, sh: h },
      { sx: w * 0.1, sy: h * 0.12, sw: w * 0.8, sh: h * 0.76 },
      { sx: w * 0.15, sy: h * 0.2, sw: w * 0.7, sh: h * 0.6 },
      { sx: (w - minSide * 0.85) / 2, sy: (h - minSide * 0.85) / 2, sw: minSide * 0.85, sh: minSide * 0.85 },
      { sx: (w - minSide * 0.75) / 2, sy: Math.max(0, h * 0.18), sw: minSide * 0.75, sh: Math.min(minSide * 0.75, h * 0.75) },
    ];

    let rawDecoded: string | null = await tryNativeBarcodeDetector(img);

    if (!rawDecoded) {
      for (const region of regions) {
        const c1 = renderRegionToCanvas(img, region, 1200, false);
        rawDecoded = (c1 ? await tryNativeBarcodeDetector(c1) : null) || tryJsQrOnCanvas(c1);
        if (rawDecoded) break;

        const c2 = renderRegionToCanvas(img, region, 1800, false);
        rawDecoded = tryJsQrOnCanvas(c2);
        if (rawDecoded) break;

        const c3 = renderRegionToCanvas(img, region, 1200, true);
        rawDecoded = tryJsQrOnCanvas(c3);
        if (rawDecoded) break;
      }
    }

    if (!rawDecoded) {
      throw new Error(
        'Không tìm thấy mã QR trong ảnh! Vui lòng tải ảnh chụp rõ nét Mã QR cá nhân từ ứng dụng Zalo.'
      );
    }

    if (rawDecoded.startsWith('000201')) {
      throw new Error(
        'Đây là mã QR chuyển khoản ngân hàng (VietQR). Vui lòng tải lên ảnh Mã QR cá nhân của ứng dụng Zalo!'
      );
    }

    if (!isValidZaloUrl(rawDecoded)) {
      throw new Error(
        'Mã QR trong ảnh không phải là link trang cá nhân Zalo hợp lệ!'
      );
    }

    return normalizeZaloUrl(rawDecoded);
  } finally {
    // Giải phóng bộ nhớ ảnh ngay lập tức, tuyệt đối không lưu ảnh
    URL.revokeObjectURL(objectUrl);
  }
}
