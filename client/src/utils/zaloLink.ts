/**
 * Trích xuất và chuẩn hóa số điện thoại Zalo Việt Nam về dạng nội địa (0xxxxxxxxx).
 * Hỗ trợ nhập trực tiếp SĐT (0..., +84..., 84...) hoặc link dạng https://zalo.me/<sdt>.
 * Không chấp nhận link QR cũ (zaloapp.com/qr/..., qr.zalo.me/...) hoặc đường dẫn không phải SĐT.
 */
export function extractZaloPhone(raw?: string | null): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';

  let phoneCandidate = trimmed;

  // Trường hợp đã là link zalo.me/<sdt> (có hoặc không có https://)
  if (/^(https?:\/\/)?(www\.)?zalo\.me\//i.test(trimmed)) {
    const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    try {
      const parsed = new URL(withProtocol);
      const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
      if (host !== 'zalo.me') return '';
      const segments = parsed.pathname.split('/').filter(Boolean);
      if (segments.length !== 1) return '';
      phoneCandidate = decodeURIComponent(segments[0]);
    } catch {
      return '';
    }
  } else if (/^https?:\/\//i.test(trimmed) || /^zalo:\/\//i.test(trimmed)) {
    return '';
  }

  const digits = phoneCandidate.trim().replace(/[\s.()-]/g, '');
  if (!digits) return '';

  if (/^(\+84|84)\d{8,10}$/.test(digits)) {
    return '0' + digits.replace(/^(\+84|84)/, '');
  }
  if (/^0\d{8,10}$/.test(digits)) {
    return digits;
  }

  return '';
}

/**
 * Tạo link Zalo chuẩn https://zalo.me/<sdt> từ SĐT Zalo hoặc link zalo.me/<sdt>.
 */
export function buildZaloPhoneUrl(raw?: string | null): string | null {
  const phone = extractZaloPhone(raw);
  return phone ? `https://zalo.me/${phone}` : null;
}

/**
 * Chuẩn hóa SĐT Zalo (hoặc link zalo.me/<sdt>) thành URL https://zalo.me/<sdt> để lưu vào DB.
 */
export function normalizeZaloUrl(raw?: string | null): string {
  return buildZaloPhoneUrl(raw) || '';
}

/**
 * Kiểm tra giá trị SĐT Zalo / link zalo.me/<sdt> có hợp lệ không.
 */
export function isValidZaloUrl(raw?: string | null): boolean {
  return Boolean(extractZaloPhone(raw));
}

/**
 * Lấy URL mở ứng dụng Zalo (https://zalo.me/<sdt>) chỉ từ trường zaloUrl của nhân sự.
 * Không fallback sang SĐT liên hệ và không dùng link QR cũ.
 */
export function getZaloOpenUrl(zaloUrl?: string | null): string | null {
  return buildZaloPhoneUrl(zaloUrl);
}
