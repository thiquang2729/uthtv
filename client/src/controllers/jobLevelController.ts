import { jobLevelRepository } from '../models/repositories/jobLevelRepository';
import type { JobLevelSetting } from '../models/entities';
import { AppError } from '../core/errors';

export const jobLevelController = {
  getJobLevels: async (): Promise<JobLevelSetting[]> => {
    return jobLevelRepository.findJobLevels();
  },

  getJobLevelsSync: (): JobLevelSetting[] => {
    return jobLevelRepository.getJobLevelsSync();
  },

  saveJobLevel: async (setting: Partial<JobLevelSetting>): Promise<JobLevelSetting> => {
    const cleanCode = (setting.code || '').trim().toUpperCase();
    if (!cleanCode) {
      throw new AppError('Mã cấp độ (Code) không được để trống!', 'INVALID_LEVEL_CODE', 400);
    }

    const cleanName = (setting.name || '').trim();
    if (!cleanName) {
      throw new AppError('Tên hiển thị cấp độ không được để trống!', 'INVALID_LEVEL_NAME', 400);
    }

    const pay = Number(setting.defaultPay);
    if (isNaN(pay) || pay < 0) {
      throw new AppError('Mức thù lao phải là số tiền hợp lệ (>= 0 VNĐ)!', 'INVALID_DEFAULT_PAY', 400);
    }

    const fullSetting: JobLevelSetting = {
      code: cleanCode,
      name: cleanName,
      description: setting.description?.trim() || '',
      defaultPay: pay,
      color: setting.color || 'blue',
      icon: setting.icon || '⭐',
      isActive: setting.isActive !== false,
      sortOrder: Number(setting.sortOrder) || 0,
    };

    return jobLevelRepository.upsertJobLevel(fullSetting);
  },

  deleteJobLevel: async (code: string): Promise<void> => {
    const cleanCode = (code || '').trim().toUpperCase();
    if (!cleanCode) return;
    if (cleanCode === 'LEVEL_1' || cleanCode === 'LEVEL_2' || cleanCode === 'OTHER') {
      throw new AppError('Không thể xóa 3 cấp độ mặc định của hệ thống! Bạn có thể chỉnh sửa mức tiền hoặc tắt trạng thái kích hoạt.', 'CANNOT_DELETE_DEFAULT_LEVEL', 400);
    }
    return jobLevelRepository.deleteJobLevel(cleanCode);
  },

  resetDefaults: async (): Promise<JobLevelSetting[]> => {
    return jobLevelRepository.resetDefaults();
  },

  getRateForLevelSync: (levelCode?: string): number => {
    return jobLevelRepository.getRateForLevelSync(levelCode);
  },
};
