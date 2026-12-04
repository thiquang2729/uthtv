/**
 * Tiện ích xử lý vị trí, tọa độ GPS và liên kết Google Maps
 */

export interface GpsCoordinates {
  lat: string;
  lng: string;
}

/**
 * Trích xuất tọa độ GPS từ chuỗi vị trí bất kỳ
 * Hỗ trợ các định dạng:
 * - "Vị trí GPS (10.846846, 106.639467)"
 * - "GPS: 10.846846, 106.639467"
 * - "(GPS: 10.846846, 106.639467)"
 * - "10.846846, 106.639467"
 * - "Số 2 Võ Oanh (10.8033, 106.7145)"
 */
export function extractGpsCoordinates(rawLocation?: string | null): GpsCoordinates | null {
  if (!rawLocation) return null;
  const match = rawLocation.match(/(-?\d+\.\d+)[,\s]+(-?\d+\.\d+)/);
  if (match) {
    const lat = parseFloat(match[1]);
    const lng = parseFloat(match[2]);
    if (!isNaN(lat) && !isNaN(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
      return { lat: match[1], lng: match[2] };
    }
  }
  return null;
}

/**
 * Trả về link Google Maps chính xác:
 * - Nếu có tọa độ GPS -> mở trực tiếp tọa độ (Google Maps sẽ ghim điểm chuẩn xác, không tìm kiếm văn bản)
 * - Nếu là tên địa điểm -> làm sạch chuỗi thừa và tìm kiếm vị trí
 */
export function getGoogleMapsUrl(location?: string | null): string {
  const raw = (location || '').trim();
  if (!raw) {
    return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent('Trường Đại học Giao thông Vận tải TP.HCM');
  }

  const coords = extractGpsCoordinates(raw);
  if (coords) {
    return `https://www.google.com/maps/search/?api=1&query=${coords.lat},${coords.lng}`;
  }

  const lower = raw.toLowerCase();
  if (
    lower.includes('hội trường a') ||
    lower.includes('cơ sở chính') ||
    lower.includes('võ oanh') ||
    lower.includes('cơ sở 1')
  ) {
    return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent('Trường Đại học Giao thông Vận tải TP.HCM, Số 2 Võ Oanh, Phường 25, Bình Thạnh, TP.HCM');
  }
  if (lower.includes('cơ sở 2') || lower.includes('tô ký')) {
    return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent('Trường Đại học Giao thông Vận tải TP.HCM Cơ sở 2, 70 Tô Ký, Tân Chánh Hiệp, Quận 12, TP.HCM');
  }
  if (lower.includes('cơ sở 3') || lower.includes('thủ đức') || lower.includes('iec')) {
    return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent('Trường Đại học Giao thông Vận tải TP.HCM Cơ sở 3, Phước Long B, Thành phố Thủ Đức, TP.HCM');
  }

  const cleaned = raw
    .replace(/Vị trí GPS \([^)]+\)/gi, '')
    .replace(/\s*\(GPS:[^)]+\)/gi, '')
    .trim();

  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(cleaned || raw)}`;
}

/**
 * Định dạng nhãn hiển thị vị trí trên giao diện (Table / Badge / Tag):
 * Loại bỏ chữ "Vị trí GPS ()" thô, nếu có tên địa điểm kèm tọa độ thì giữ tên địa điểm gọn gàng
 */
export function formatLocationDisplay(location?: string | null): string {
  const raw = (location || '').trim();
  if (!raw) return 'Khuôn viên UTH';

  // Dạng chuỗi chỉ có "Vị trí GPS (lat, lng)" -> đổi thành "Tọa độ: lat, lng"
  const pureGpsMatch = raw.match(/^Vị trí GPS \(\s*(-?\d+\.\d+)\s*,?\s*(-?\d+\.\d+)\s*\)$/i);
  if (pureGpsMatch) {
    const lat = parseFloat(pureGpsMatch[1]);
    const lng = parseFloat(pureGpsMatch[2]);
    if (!isNaN(lat) && !isNaN(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
      return `Tọa độ: ${pureGpsMatch[1]}, ${pureGpsMatch[2]}`;
    }
  }

  if (raw.toLowerCase().startsWith('vị trí gps')) {
    const coords = extractGpsCoordinates(raw);
    if (coords) {
      return `Tọa độ: ${coords.lat}, ${coords.lng}`;
    }
  }

  // Dạng có tên kèm (GPS: lat, lng) hoặc (lat, lng) -> chỉ hiển thị tên địa điểm cho gọn gàng
  const namedWithGps = raw.match(/^(.+?)\s*\((?:GPS:)?\s*(-?\d+\.\d+)[,\s]+(-?\d+\.\d+)\)$/i);
  if (namedWithGps && namedWithGps[1].trim()) {
    const lat = parseFloat(namedWithGps[2]);
    const lng = parseFloat(namedWithGps[3]);
    if (!isNaN(lat) && !isNaN(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
      return namedWithGps[1].trim();
    }
  }

  return raw;
}
