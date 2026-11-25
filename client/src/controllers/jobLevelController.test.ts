import { describe, it, expect, vi, beforeEach } from 'vitest';
import { jobLevelController } from './jobLevelController';
import { jobLevelRepository } from '../models/repositories/jobLevelRepository';
import { AppError } from '../core/errors';

vi.mock('../models/repositories/jobLevelRepository', () => ({
  jobLevelRepository: {
    findJobLevels: vi.fn(),
    getJobLevelsSync: vi.fn(),
    upsertJobLevel: vi.fn(),
    deleteJobLevel: vi.fn(),
    resetDefaults: vi.fn(),
    getRateForLevelSync: vi.fn(),
  },
}));

describe('jobLevelController', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('getJobLevels', () => {
    it('returns list of job level settings from repository', async () => {
      const mockLevels = [
        { code: 'LEVEL_1', name: 'Level 1', defaultPay: 300000, isActive: true },
        { code: 'LEVEL_2', name: 'Level 2', defaultPay: 200000, isActive: true },
      ];
      vi.mocked(jobLevelRepository.findJobLevels).mockResolvedValue(mockLevels as any);

      const result = await jobLevelController.getJobLevels();
      expect(result).toEqual(mockLevels);
      expect(jobLevelRepository.findJobLevels).toHaveBeenCalledTimes(1);
    });
  });

  describe('getJobLevelsSync', () => {
    it('calls getJobLevelsSync on repository', () => {
      const mockLevels = [{ code: 'LEVEL_1', name: 'Level 1', defaultPay: 300000 }];
      vi.mocked(jobLevelRepository.getJobLevelsSync).mockReturnValue(mockLevels as any);

      const result = jobLevelController.getJobLevelsSync();
      expect(result).toEqual(mockLevels);
      expect(jobLevelRepository.getJobLevelsSync).toHaveBeenCalledTimes(1);
    });
  });

  describe('getRateForLevelSync', () => {
    it('delegates rate lookup to repository with provided code', () => {
      vi.mocked(jobLevelRepository.getRateForLevelSync).mockReturnValue(300000);

      const rate = jobLevelController.getRateForLevelSync('LEVEL_1');
      expect(rate).toBe(300000);
      expect(jobLevelRepository.getRateForLevelSync).toHaveBeenCalledWith('LEVEL_1');
    });
  });

  describe('saveJobLevel', () => {
    it('throws error when code is missing or whitespace', async () => {
      await expect(
        jobLevelController.saveJobLevel({ code: '   ', name: 'Test Level', defaultPay: 200000 })
      ).rejects.toThrow('Mã cấp độ (Code) không được để trống!');
    });

    it('throws error when name is missing or whitespace', async () => {
      await expect(
        jobLevelController.saveJobLevel({ code: 'LEVEL_NEW', name: '   ', defaultPay: 200000 })
      ).rejects.toThrow('Tên hiển thị cấp độ không được để trống!');
    });

    it('throws error when defaultPay is negative', async () => {
      await expect(
        jobLevelController.saveJobLevel({ code: 'LEVEL_NEW', name: 'Level New', defaultPay: -50000 })
      ).rejects.toThrow('Mức thù lao phải là số tiền hợp lệ');
    });

    it('sanitizes code and default fields before saving', async () => {
      vi.mocked(jobLevelRepository.upsertJobLevel).mockImplementation(async (setting) => setting);

      const result = await jobLevelController.saveJobLevel({
        code: '  level_vip  ',
        name: '  Cấp VIP  ',
        defaultPay: 500000,
        description: '  Mô tả VIP  ',
      });

      expect(result.code).toBe('LEVEL_VIP');
      expect(result.name).toBe('Cấp VIP');
      expect(result.defaultPay).toBe(500000);
      expect(result.description).toBe('Mô tả VIP');
      expect(result.isActive).toBe(true);
      expect(jobLevelRepository.upsertJobLevel).toHaveBeenCalledWith(
        expect.objectContaining({
          code: 'LEVEL_VIP',
          name: 'Cấp VIP',
          defaultPay: 500000,
        })
      );
    });
  });

  describe('deleteJobLevel', () => {
    it('prevents deletion of default system level LEVEL_1', async () => {
      await expect(jobLevelController.deleteJobLevel('LEVEL_1')).rejects.toThrow(
        'Không thể xóa 3 cấp độ mặc định của hệ thống!'
      );
      expect(jobLevelRepository.deleteJobLevel).not.toHaveBeenCalled();
    });

    it('prevents deletion of default system level LEVEL_2', async () => {
      await expect(jobLevelController.deleteJobLevel('LEVEL_2')).rejects.toThrow(
        'Không thể xóa 3 cấp độ mặc định của hệ thống!'
      );
    });

    it('prevents deletion of default system level OTHER', async () => {
      await expect(jobLevelController.deleteJobLevel('OTHER')).rejects.toThrow(
        'Không thể xóa 3 cấp độ mặc định của hệ thống!'
      );
    });

    it('allows deleting custom level', async () => {
      vi.mocked(jobLevelRepository.deleteJobLevel).mockResolvedValue(undefined);

      await jobLevelController.deleteJobLevel('CUSTOM_LEVEL');
      expect(jobLevelRepository.deleteJobLevel).toHaveBeenCalledWith('CUSTOM_LEVEL');
    });
  });

  describe('resetDefaults', () => {
    it('calls repository resetDefaults', async () => {
      vi.mocked(jobLevelRepository.resetDefaults).mockResolvedValue([]);

      await jobLevelController.resetDefaults();
      expect(jobLevelRepository.resetDefaults).toHaveBeenCalledTimes(1);
    });
  });
});
