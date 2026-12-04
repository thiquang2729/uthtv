import { supabase } from '../../core/supabaseClient';
import { mapJobLevelSetting } from '../mappers';
import type { JobLevelSetting } from '../entities';

export const DEFAULT_JOB_LEVELS: JobLevelSetting[] = [
  {
    code: 'LEVEL_1',
    name: 'Level 1 (Sự kiện chính / Ưu tiên cao)',
    description: 'Sự kiện lớn cấp trường, Talkshow, Hội trường A, yêu cầu kỹ thuật & độ tập trung cao',
    defaultPay: 300000,
    isActive: true,
    sortOrder: 1,
  },
  {
    code: 'LEVEL_2',
    name: 'Level 2 (Tiêu chuẩn / Phổ thông)',
    description: 'Chương trình định kỳ, hoạt động khoa / CLB, ca quay chụp vừa và nhỏ',
    defaultPay: 200000,
    isActive: true,
    sortOrder: 2,
  },
  {
    code: 'OTHER',
    name: 'Level Khác / Dự án phụ',
    description: 'Hỗ trợ kỹ thuật nhanh, bàn giao tư liệu, công việc tác nghiệp ngắn hạn',
    defaultPay: 150000,
    isActive: true,
    sortOrder: 3,
  },
];

let inMemoryLevelMap: Record<string, JobLevelSetting> = DEFAULT_JOB_LEVELS.reduce((acc, curr) => {
  acc[curr.code] = curr;
  return acc;
}, {} as Record<string, JobLevelSetting>);

let cachedLevelsList: JobLevelSetting[] = [...DEFAULT_JOB_LEVELS];

const updateMemoryCache = (levels: JobLevelSetting[]) => {
  cachedLevelsList = levels;
  inMemoryLevelMap = levels.reduce((acc, curr) => {
    acc[curr.code] = curr;
    return acc;
  }, {} as Record<string, JobLevelSetting>);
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

    const mapped = data.map(mapJobLevelSetting);
    updateMemoryCache(mapped);
    return mapped;
  },

  upsertJobLevel: async (setting: JobLevelSetting): Promise<JobLevelSetting> => {
    const { data, error } = await supabase
      .from('job_levels')
      .upsert(
        {
          code: setting.code,
          name: setting.name,
          description: setting.description || null,
          default_pay: Number(setting.defaultPay) || 0,
          color: setting.color || 'blue',
          icon: setting.icon || '⭐',
          is_active: setting.isActive !== false,
          sort_order: setting.sortOrder || 0,
        },
        { onConflict: 'code' }
      )
      .select()
      .single();

    if (error) throw error;
    const mapped = mapJobLevelSetting(data);

    const updated = cachedLevelsList.filter((l) => l.code !== mapped.code);
    updated.push(mapped);
    updated.sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
    updateMemoryCache(updated);

    return mapped;
  },

  deleteJobLevel: async (code: string): Promise<void> => {
    const { error } = await supabase.from('job_levels').delete().eq('code', code);
    if (error) throw error;
    updateMemoryCache(cachedLevelsList.filter((l) => l.code !== code));
  },

  resetDefaults: async (): Promise<JobLevelSetting[]> => {
    for (const lvl of DEFAULT_JOB_LEVELS) {
      const { error } = await supabase.from('job_levels').upsert(
        {
          code: lvl.code,
          name: lvl.name,
          description: lvl.description,
          default_pay: lvl.defaultPay,
          color: lvl.color,
          icon: lvl.icon,
          is_active: lvl.isActive,
          sort_order: lvl.sortOrder,
        },
        { onConflict: 'code' }
      );
      if (error) throw error;
    }
    return jobLevelRepository.findJobLevels();
  },

  getJobLevelsSync: (): JobLevelSetting[] => {
    return cachedLevelsList;
  },

  getRateForLevelSync: (levelCode?: string): number => {
    if (!levelCode) return 0;
    const cleanCode = levelCode.trim().toUpperCase();
    const matched = inMemoryLevelMap[cleanCode];
    if (matched) {
      if (matched.isActive === false) return 0;
      return Number(matched.defaultPay) || 0;
    }

    if (cleanCode === 'LEVEL_1') return 300000;
    if (cleanCode === 'LEVEL_2') return 200000;
    if (cleanCode === 'OTHER') return 150000;

    return 0;
  },
};
