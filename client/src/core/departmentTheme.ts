export type DepartmentCode = 'CONTENT' | 'TECHNICAL' | 'LOGISTICS';
export type DepartmentThemeKey = 'default' | 'content' | 'technical' | 'logistics';

export interface DepartmentBrandMeta {
  code: DepartmentCode;
  themeKey: Exclude<DepartmentThemeKey, 'default'>;
  label: string;
  shortLabel: string;
  colorName: string;
  tagline: string;
  hex: string;
  hoverHex: string;
  darkHex: string;
  softBg: string;
  borderHex: string;
  badgeClass: string;
  dotClass: string;
}

/**
 * Bảng màu nhận diện chuẩn 3 Ban UTH-TV Media:
 * - Biên Tập (CONTENT): Nâu cam — nhiệt huyết, sáng tạo và luôn sẵn sàng kể chuyện
 * - Kỹ Thuật (TECHNICAL): Xanh lam — tin cậy, chuyên nghiệp và vững vàng
 * - Hậu Cần (LOGISTICS): Teal — kết nối đồng đội, linh hoạt trong từng vai trò
 * - SUPER_ADMIN / Mặc định: UTH Teal (#007A73)
 */
export const DEPARTMENT_BRAND_META: Record<DepartmentCode, DepartmentBrandMeta> = {
  CONTENT: {
    code: 'CONTENT',
    themeKey: 'content',
    label: 'Ban Biên Tập',
    shortLabel: 'Biên Tập',
    colorName: 'Nâu cam',
    tagline: 'Nhiệt huyết, sáng tạo và luôn sẵn sàng kể chuyện',
    hex: '#C86419',
    hoverHex: '#9A460E',
    darkHex: '#F59E42',
    softBg: '#FFF4EB',
    borderHex: '#F2BC8E',
    badgeClass:
      'border-[#F2BC8E] bg-[#FFF4EB] text-[#9A460E] dark:border-orange-400/35 dark:bg-orange-500/15 dark:text-orange-300',
    dotClass: 'bg-[#C86419] dark:bg-[#F59E42]',
  },
  TECHNICAL: {
    code: 'TECHNICAL',
    themeKey: 'technical',
    label: 'Ban Kỹ Thuật',
    shortLabel: 'Kỹ Thuật',
    colorName: 'Xanh lam',
    tagline: 'Tin cậy, chuyên nghiệp và vững vàng',
    hex: '#1D5FA7',
    hoverHex: '#14467D',
    darkHex: '#60A5FA',
    softBg: '#EFF6FF',
    borderHex: '#93C5FD',
    badgeClass:
      'border-[#93C5FD] bg-[#EFF6FF] text-[#14467D] dark:border-blue-400/35 dark:bg-blue-500/15 dark:text-blue-300',
    dotClass: 'bg-[#1D5FA7] dark:bg-[#60A5FA]',
  },
  LOGISTICS: {
    code: 'LOGISTICS',
    themeKey: 'logistics',
    label: 'Ban Hậu Cần',
    shortLabel: 'Hậu Cần',
    colorName: 'Teal',
    tagline: 'Kết nối đồng đội, linh hoạt trong từng vai trò',
    hex: '#0D9488',
    hoverHex: '#0F766E',
    darkHex: '#2DD4BF',
    softBg: '#F0FDFA',
    borderHex: '#5EEAD4',
    badgeClass:
      'border-[#5EEAD4] bg-[#F0FDFA] text-[#0F766E] dark:border-teal-400/35 dark:bg-teal-500/15 dark:text-teal-300',
    dotClass: 'bg-[#0D9488] dark:bg-[#2DD4BF]',
  },
};

function mapSingleTokenToDepartmentCode(token: string): DepartmentCode | null {
  const upper = token.trim().toUpperCase();
  if (!upper || upper === 'ALL' || upper === 'GENERAL' || upper === 'MANAGEMENT') {
    return null;
  }
  if (
    upper === 'CONTENT' ||
    upper === 'MC' ||
    upper.includes('CONTENT') ||
    upper.includes('BIÊN TẬP') ||
    upper.includes('BIEN TAP') ||
    upper.includes('NỘI DUNG') ||
    upper.includes('NOI DUNG') ||
    upper.includes('KỊCH BẢN') ||
    upper.includes('KICH BAN')
  ) {
    return 'CONTENT';
  }
  if (
    upper === 'LOGISTICS' ||
    upper === 'HAU_CAN' ||
    upper.includes('HẬU CẦN') ||
    upper.includes('HAU CAN') ||
    upper.includes('SẢN XUẤT') ||
    upper.includes('SAN XUAT')
  ) {
    return 'LOGISTICS';
  }
  if (
    upper === 'TECHNICAL' ||
    upper === 'DESIGN' ||
    upper === 'KY_THUAT' ||
    upper === 'THIET_KE' ||
    upper.includes('KỸ THUẬT') ||
    upper.includes('KY THUAT') ||
    upper.includes('QUAY') ||
    upper.includes('DỰNG') ||
    upper.includes('THIẾT KẾ') ||
    upper.includes('THIET KE')
  ) {
    return 'TECHNICAL';
  }
  return null;
}

/**
 * Lấy Ban chính đầu tiên của nhân sự từ chuỗi department (VD: "CONTENT,TECHNICAL" -> "CONTENT").
 * Trả về null nếu là "ALL" hoặc rỗng.
 */
export function resolvePrimaryDepartmentCode(
  department?: string | string[] | null
): DepartmentCode | null {
  if (!department) return null;
  const tokens = Array.isArray(department)
    ? department.map((d) => String(d || '').trim()).filter(Boolean)
    : String(department)
        .split(',')
        .map((d) => d.trim())
        .filter(Boolean);

  if (tokens.length === 0) return null;
  const first = tokens[0].toUpperCase();
  if (first === 'ALL') return null;

  return mapSingleTokenToDepartmentCode(first);
}

/**
 * Xác định theme giao diện theo tài khoản đang đăng nhập:
 * - SUPER_ADMIN: luôn dùng theme mặc định ('default' - UTH Teal #007A73)
 * - ADMIN & EMPLOYEE: theo Ban chính đầu tiên ('content' | 'technical' | 'logistics');
 *   nếu department là 'ALL' hoặc rỗng thì dùng 'default'.
 */
export function resolveUserDepartmentTheme(
  role?: string | null,
  department?: string | string[] | null
): DepartmentThemeKey {
  if (role === 'SUPER_ADMIN') {
    return 'default';
  }
  const primary = resolvePrimaryDepartmentCode(department);
  if (!primary) return 'default';
  return DEPARTMENT_BRAND_META[primary].themeKey;
}

export function getDepartmentBrandMeta(
  department?: string | string[] | null
): DepartmentBrandMeta | null {
  const code = resolvePrimaryDepartmentCode(department);
  return code ? DEPARTMENT_BRAND_META[code] : null;
}
