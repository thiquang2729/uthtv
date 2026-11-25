import { supabase } from '../../core/supabaseClient';
import { mapJobLevelSetting } from '../mappers';
import type { JobLevelSetting } from '../entities';

export const JOB_LEVEL_STORAGE_KEY = 'uth_job_level_settings';

export const DEFAULT_JOB_LEVELS: JobLevelSetting[] = [
  {
    code: 'LEVEL_1',
    name: '⭐ Level 1 (Sự kiện chính / Ưu tiên cao)',
    description: 'Sự kiện lớn cấp trường, Talkshow, Hội trường A, yêu cầu kỹ thuật & độ tập trung cao',
    defaultPay: 300000,
    color: 'gold',
    icon: '⭐',
    isActive: true,
    sortOrder: 1,
  },
  {
    code: 'LEVEL_2',
    name: '🔷 Level 2 (Tiêu chuẩn / Phổ thông)',
    description: 'Chương trình định kỳ, hoạt động khoa / CLB, ca quay chụp vừa và nhỏ',
    defaultPay: 200000,
    color: 'blue',
    icon: '🔷',
    isActive: true,
    sortOrder: 2,
  },
  {
    code: 'OTHER',
    name: '⚪ Level Khác / Dự án phụ',
    description: 'Hỗ trợ kỹ thuật nhanh, bàn giao tư liệu, công việc tác nghiệp ngắn hạn',
    defaultPay: 150000,
    color: 'default',
    icon: '⚪',
    isActive: true,
    sortOrder: 3,
  },
];

let inMemoryLevelMap: Record<string, JobLevelSetting> | null = null;

const getLocalJobLevels = (): JobLevelSetting[] => {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return DEFAULT_JOB_LEVELS;
    }
    const raw = window.localStorage.getItem(JOB_LEVEL_STORAGE_KEY);
    if (!raw) {
      window.localStorage.setItem(JOB_LEVEL_STORAGE_KEY, JSON.stringify(DEFAULT_JOB_LEVELS));
      return DEFAULT_JOB_LEVELS;
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed;
    }
    return DEFAULT_JOB_LEVELS;
  } catch {
    return DEFAULT_JOB_LEVELS;
  }
};

const saveLocalJobLevels = (levels: JobLevelSetting[]) => {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(JOB_LEVEL_STORAGE_KEY, JSON.stringify(levels));
  } catch {
    // ignore
  }
  inMemoryLevelMap = levels.reduce((acc, curr) => {
    acc[curr.code] = curr;
    return acc;
  }, {} as Record<string, JobLevelSetting>);
};

const updateMemoryCache = (levels: JobLevelSetting[]) => {
  inMemoryLevelMap = levels.reduce((acc, curr) => {
    acc[curr.code] = curr;
    return acc;
  }, {} as Record<string, JobLevelSetting>);
};

export const jobLevelRepository = {
  findJobLevels: async (): Promise<JobLevelSetting[]> => {
    try {
      const { data, error } = await supabase
        .from('job_levels')
        .select('*')
        .order('sort_order', { ascending: true });

      if (!error && Array.isArray(data) && data.length > 0) {
        const mapped = data.map(mapJobLevelSetting);
        saveLocalJobLevels(mapped);
        return mapped;
      }
    } catch {
      // Supabase table may not exist yet; fall back smoothly to local storage
    }

    const localLevels = getLocalJobLevels();
    updateMemoryCache(localLevels);
    return localLevels;
  },

  upsertJobLevel: async (setting: JobLevelSetting): Promise<JobLevelSetting> => {
    const currentList = getLocalJobLevels();
    const idx = currentList.findIndex((item) => item.code === setting.code);
    let updatedList: JobLevelSetting[];

    if (idx >= 0) {
      updatedList = currentList.map((item, i) => (i === idx ? { ...item, ...setting } : item));
    } else {
      updatedList = [...currentList, { ...setting, sortOrder: setting.sortOrder || currentList.length + 1 }];
    }

    saveLocalJobLevels(updatedList);

    // Sync to Supabase in background
    try {
      await supabase.from('job_levels').upsert(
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
      );
    } catch {
      // Ignore Supabase sync failure if offline or table unmigrated
    }

    return setting;
  },

  deleteJobLevel: async (code: string): Promise<void> => {
    const currentList = getLocalJobLevels();
    const filtered = currentList.filter((item) => item.code !== code);
    saveLocalJobLevels(filtered);

    try {
      await supabase.from('job_levels').delete().eq('code', code);
    } catch {
      // ignore
    }
  },

  resetDefaults: async (): Promise<JobLevelSetting[]> => {
    saveLocalJobLevels(DEFAULT_JOB_LEVELS);
    try {
      for (const lvl of DEFAULT_JOB_LEVELS) {
        await supabase.from('job_levels').upsert(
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
      }
    } catch {
      // ignore
    }
    return DEFAULT_JOB_LEVELS;
  },

  getJobLevelsSync: (): JobLevelSetting[] => {
    return getLocalJobLevels();
  },

  getRateForLevelSync: (levelCode?: string): number => {
    if (!levelCode) return 0;
    const cleanCode = levelCode.trim().toUpperCase();

    if (!inMemoryLevelMap) {
      const list = getLocalJobLevels();
      updateMemoryCache(list);
    }

    const matched = inMemoryLevelMap ? inMemoryLevelMap[cleanCode] : null;
    if (matched && matched.isActive !== false) {
      return Number(matched.defaultPay) || 0;
    }

    // Default static fallbacks if not found
    if (cleanCode === 'LEVEL_1') return 300000;
    if (cleanCode === 'LEVEL_2') return 200000;
    if (cleanCode === 'OTHER') return 150000;

    return 0;
  },
};
