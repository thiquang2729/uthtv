import { supabase } from '../../core/supabaseClient';
import { AppError } from '../../core/errors';
import { mapJobLevelSetting, normalizeJobLevelDepartment } from '../mappers';
import type { JobLevelDepartment, JobLevelSetting } from '../entities';

export const JOB_LEVEL_DEPARTMENTS: readonly JobLevelDepartment[] = [
  'TECHNICAL',
  'CONTENT',
  'LOGISTICS',
] as const;

export const JOB_LEVEL_DEPARTMENT_META: Record<
  JobLevelDepartment,
  {
    code: JobLevelDepartment;
    label: string;
    shortLabel: string;
    description: string;
  }
> = {
  TECHNICAL: {
    code: 'TECHNICAL',
    label: 'Ban Kỹ Thuật',
    shortLabel: 'Kỹ Thuật',
    description: 'Quay phim, dựng video, thiết kế đồ họa, kỹ thuật livestream',
  },
  CONTENT: {
    code: 'CONTENT',
    label: 'Ban Biên Tập / Content',
    shortLabel: 'Content',
    description: 'Biên tập nội dung, kịch bản, dẫn chương trình (MC), truyền thông',
  },
  LOGISTICS: {
    code: 'LOGISTICS',
    label: 'Ban Hậu Cần',
    shortLabel: 'Hậu Cần',
    description: 'Sản xuất hiện trường, đạo cụ, điều phối sự kiện',
  },
};

export const resolveJobLevelDepartment = (
  department?: string | null,
  fallbackRole?: string | null
): JobLevelDepartment => {
  const tryParse = (raw?: string | null): JobLevelDepartment | null => {
    if (!raw) return null;
    const first = String(raw).split(',')[0].trim().toUpperCase();
    if (!first || first === 'ALL') return null;
    if (
      first === 'CONTENT' ||
      first === 'MC' ||
      first.includes('CONTENT') ||
      first.includes('BIÊN TẬP') ||
      first.includes('BIEN TAP') ||
      first.includes('NỘI DUNG') ||
      first.includes('NOI DUNG') ||
      first.includes('KỊCH BẢN') ||
      first.includes('KICH BAN') ||
      first.includes('HOST')
    ) {
      return 'CONTENT';
    }
    if (
      first === 'LOGISTICS' ||
      first.includes('HẬU CẦN') ||
      first.includes('HAU CAN') ||
      first.includes('SẢN XUẤT') ||
      first.includes('SAN XUAT') ||
      first.includes('ĐẠO CỤ') ||
      first.includes('DAO CU')
    ) {
      return 'LOGISTICS';
    }
    if (
      first === 'TECHNICAL' ||
      first === 'DESIGN' ||
      first.includes('KỸ THUẬT') ||
      first.includes('KY THUAT') ||
      first.includes('QUAY') ||
      first.includes('DỰNG') ||
      first.includes('CAMERA') ||
      first.includes('THIẾT KẾ') ||
      first.includes('THIET KE')
    ) {
      return 'TECHNICAL';
    }
    return null;
  };

  return tryParse(department) ?? tryParse(fallbackRole) ?? 'TECHNICAL';
};

export const DEFAULT_JOB_LEVELS: JobLevelSetting[] = [
  // Ban Kỹ Thuật
  {
    department: 'TECHNICAL',
    code: 'LEVEL_1',
    name: 'Level 1 (Sự kiện chính / Ưu tiên cao)',
    description: 'Sự kiện lớn cấp trường, Talkshow, Hội trường A, yêu cầu kỹ thuật & độ tập trung cao',
    defaultPay: 300000,
    color: 'gold',
    icon: '⭐',
    isActive: true,
    sortOrder: 1,
  },
  {
    department: 'TECHNICAL',
    code: 'LEVEL_2',
    name: 'Level 2 (Tiêu chuẩn / Phổ thông)',
    description: 'Chương trình định kỳ, hoạt động khoa / CLB, ca quay chụp vừa và nhỏ',
    defaultPay: 200000,
    color: 'blue',
    icon: '🔷',
    isActive: true,
    sortOrder: 2,
  },
  {
    department: 'TECHNICAL',
    code: 'OTHER',
    name: 'Level Khác / Dự án phụ',
    description: 'Hỗ trợ kỹ thuật nhanh, bàn giao tư liệu, công việc tác nghiệp ngắn hạn',
    defaultPay: 150000,
    color: 'default',
    icon: '⚪',
    isActive: true,
    sortOrder: 3,
  },
  // Ban Biên Tập / Content
  {
    department: 'CONTENT',
    code: 'LEVEL_1',
    name: 'Level 1 (Sự kiện chính / Ưu tiên cao)',
    description: 'Kịch bản, biên tập, dẫn chương trình (MC) sự kiện lớn cấp trường, Talkshow',
    defaultPay: 300000,
    color: 'gold',
    icon: '⭐',
    isActive: true,
    sortOrder: 1,
  },
  {
    department: 'CONTENT',
    code: 'LEVEL_2',
    name: 'Level 2 (Tiêu chuẩn / Phổ thông)',
    description: 'Nội dung truyền thông, bài viết, kịch bản hoạt động khoa / CLB định kỳ',
    defaultPay: 200000,
    color: 'blue',
    icon: '🔷',
    isActive: true,
    sortOrder: 2,
  },
  {
    department: 'CONTENT',
    code: 'OTHER',
    name: 'Level Khác / Dự án phụ',
    description: 'Hỗ trợ biên tập nhanh, viết tin bài ngắn, tác nghiệp hỗ trợ nội dung',
    defaultPay: 150000,
    color: 'default',
    icon: '⚪',
    isActive: true,
    sortOrder: 3,
  },
  // Ban Hậu Cần
  {
    department: 'LOGISTICS',
    code: 'LEVEL_1',
    name: 'Level 1 (Sự kiện chính / Ưu tiên cao)',
    description: 'Điều phối hiện trường, hậu cần sản xuất cho sự kiện quy mô lớn cấp trường',
    defaultPay: 300000,
    color: 'gold',
    icon: '⭐',
    isActive: true,
    sortOrder: 1,
  },
  {
    department: 'LOGISTICS',
    code: 'LEVEL_2',
    name: 'Level 2 (Tiêu chuẩn / Phổ thông)',
    description: 'Hỗ trợ chuẩn bị đạo cụ, hậu cần chương trình định kỳ khoa / CLB',
    defaultPay: 200000,
    color: 'blue',
    icon: '🔷',
    isActive: true,
    sortOrder: 2,
  },
  {
    department: 'LOGISTICS',
    code: 'OTHER',
    name: 'Level Khác / Dự án phụ',
    description: 'Hỗ trợ hậu cần ngắn hạn, vận chuyển / bàn giao thiết bị & đạo cụ',
    defaultPay: 150000,
    color: 'default',
    icon: '⚪',
    isActive: true,
    sortOrder: 3,
  },
];

const levelKey = (department: JobLevelDepartment, code: string): string =>
  `${department}:${code.trim().toUpperCase()}`;

const sortLevels = (levels: JobLevelSetting[]): JobLevelSetting[] =>
  [...levels].sort((a, b) => {
    const deptIdxA = JOB_LEVEL_DEPARTMENTS.indexOf(a.department || 'TECHNICAL');
    const deptIdxB = JOB_LEVEL_DEPARTMENTS.indexOf(b.department || 'TECHNICAL');
    if (deptIdxA !== deptIdxB) return deptIdxA - deptIdxB;
    const orderDiff = (a.sortOrder || 0) - (b.sortOrder || 0);
    if (orderDiff !== 0) return orderDiff;
    return a.code.localeCompare(b.code);
  });

let inMemoryLevelMap: Record<string, JobLevelSetting> = {};
let cachedLevelsList: JobLevelSetting[] = [];

const updateMemoryCache = (levels: JobLevelSetting[]) => {
  const sorted = sortLevels(levels);
  cachedLevelsList = sorted;
  inMemoryLevelMap = sorted.reduce((acc, curr) => {
    const dept = curr.department || 'TECHNICAL';
    acc[levelKey(dept, curr.code)] = { ...curr, department: dept };
    return acc;
  }, {} as Record<string, JobLevelSetting>);
};

updateMemoryCache(DEFAULT_JOB_LEVELS);

const isMissingDepartmentSchemaError = (error: any): boolean => {
  const code = String(error?.code || '');
  const msg = String(error?.message || '').toLowerCase();
  return (
    code === '42703' ||
    code === 'PGRST204' ||
    code === '42P10' ||
    (msg.includes('department') && (msg.includes('column') || msg.includes('schema cache'))) ||
    msg.includes('no unique or exclusion constraint matching the on conflict')
  );
};

export const jobLevelRepository = {
  findJobLevels: async (): Promise<JobLevelSetting[]> => {
    const { data, error } = await supabase
      .from('job_levels')
      .select('*')
      .order('sort_order', { ascending: true });

    if (error || !Array.isArray(data) || data.length === 0) {
      return cachedLevelsList;
    }

    // Nếu DB chưa chạy migration 003 (chưa có cột department), nhân bản tạm ra 3 ban để giao diện hiển thị đầy đủ
    const hasDepartmentColumn = data.some((row: any) => row.department !== undefined && row.department !== null);
    let mapped: JobLevelSetting[];

    if (!hasDepartmentColumn) {
      mapped = JOB_LEVEL_DEPARTMENTS.flatMap((dept) =>
        data.map((row: any) => mapJobLevelSetting({ ...row, department: dept }))
      );
    } else {
      mapped = data.map(mapJobLevelSetting);
    }

    updateMemoryCache(mapped);
    return cachedLevelsList;
  },

  upsertJobLevel: async (setting: JobLevelSetting): Promise<JobLevelSetting> => {
    const dept = normalizeJobLevelDepartment(setting.department);
    const { data, error } = await supabase
      .from('job_levels')
      .upsert(
        {
          department: dept,
          code: setting.code,
          name: setting.name,
          description: setting.description || null,
          default_pay: Number(setting.defaultPay) || 0,
          color: setting.color || 'blue',
          icon: setting.icon || '⭐',
          is_active: setting.isActive !== false,
          sort_order: setting.sortOrder || 0,
        },
        { onConflict: 'department,code' }
      )
      .select()
      .single();

    if (error) {
      if (isMissingDepartmentSchemaError(error)) {
        throw new AppError(
          'Cơ sở dữ liệu chưa cập nhật cột phân ban cho bảng job_levels! Vui lòng chạy file migration supabase/migrations/003_job_levels_by_department.sql trên Supabase SQL Editor.',
          'JOB_LEVELS_MIGRATION_REQUIRED',
          500
        );
      }
      throw error;
    }

    const mapped = mapJobLevelSetting(data);
    const updated = cachedLevelsList.filter(
      (l) => !((l.department || 'TECHNICAL') === (mapped.department || 'TECHNICAL') && l.code === mapped.code)
    );
    updated.push(mapped);
    updateMemoryCache(updated);

    return mapped;
  },

  deleteJobLevel: async (code: string, department: JobLevelDepartment = 'TECHNICAL'): Promise<void> => {
    const dept = normalizeJobLevelDepartment(department);
    const { error } = await supabase
      .from('job_levels')
      .delete()
      .eq('code', code)
      .eq('department', dept);
    if (error) {
      if (isMissingDepartmentSchemaError(error)) {
        throw new AppError(
          'Cơ sở dữ liệu chưa chạy migration 003_job_levels_by_department.sql!',
          'JOB_LEVELS_MIGRATION_REQUIRED',
          500
        );
      }
      throw error;
    }
    updateMemoryCache(
      cachedLevelsList.filter(
        (l) => !((l.department || 'TECHNICAL') === dept && l.code === code)
      )
    );
  },

  resetDefaults: async (department?: JobLevelDepartment): Promise<JobLevelSetting[]> => {
    const targetDefaults = department
      ? DEFAULT_JOB_LEVELS.filter((l) => l.department === normalizeJobLevelDepartment(department))
      : DEFAULT_JOB_LEVELS;

    for (const lvl of targetDefaults) {
      const { error } = await supabase.from('job_levels').upsert(
        {
          department: lvl.department || 'TECHNICAL',
          code: lvl.code,
          name: lvl.name,
          description: lvl.description,
          default_pay: lvl.defaultPay,
          color: lvl.color,
          icon: lvl.icon,
          is_active: lvl.isActive,
          sort_order: lvl.sortOrder,
        },
        { onConflict: 'department,code' }
      );
      if (error) {
        if (isMissingDepartmentSchemaError(error)) {
          throw new AppError(
            'Cơ sở dữ liệu chưa cập nhật bảng job_levels theo Ban! Vui lòng chạy file migration supabase/migrations/003_job_levels_by_department.sql trên Supabase SQL Editor.',
            'JOB_LEVELS_MIGRATION_REQUIRED',
            500
          );
        }
        throw error;
      }
    }
    return jobLevelRepository.findJobLevels();
  },

  getJobLevelsSync: (department?: string | null): JobLevelSetting[] => {
    if (!department || department === 'ALL') {
      return cachedLevelsList;
    }
    const resolved = resolveJobLevelDepartment(department);
    return cachedLevelsList.filter((l) => (l.department || 'TECHNICAL') === resolved);
  },

  getRateForLevelSync: (
    levelCode?: string,
    department?: string | null,
    fallbackRole?: string | null
  ): number => {
    if (!levelCode) return 0;
    const cleanCode = levelCode.trim().toUpperCase();
    const resolvedDept = resolveJobLevelDepartment(department, fallbackRole);

    const exact = inMemoryLevelMap[levelKey(resolvedDept, cleanCode)];
    if (exact) {
      if (exact.isActive === false) return 0;
      return Number(exact.defaultPay) || 0;
    }

    // Fallback sang bảng Kỹ Thuật nếu mã cấp độ tùy chỉnh chưa khai báo riêng cho ban này
    if (resolvedDept !== 'TECHNICAL') {
      const techFallback = inMemoryLevelMap[levelKey('TECHNICAL', cleanCode)];
      if (techFallback) {
        if (techFallback.isActive === false) return 0;
        return Number(techFallback.defaultPay) || 0;
      }
    }

    // Fallback sang bất kỳ bản ghi active nào cùng mã
    const anyMatch = cachedLevelsList.find(
      (l) => l.code.toUpperCase() === cleanCode && l.isActive !== false
    );
    if (anyMatch) {
      return Number(anyMatch.defaultPay) || 0;
    }

    if (cleanCode === 'LEVEL_1') return 300000;
    if (cleanCode === 'LEVEL_2') return 200000;
    if (cleanCode === 'OTHER') return 150000;

    return 0;
  },
};
