import { describe, it, expect, vi, beforeEach } from 'vitest';
import { jobLevelController, resolveJobLevelDepartment } from './jobLevelController';
import { jobLevelRepository } from '../models/repositories/jobLevelRepository';

vi.mock('../models/repositories/jobLevelRepository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../models/repositories/jobLevelRepository')>();
  return {
    ...actual,
    jobLevelRepository: {
      findJobLevels: vi.fn(),
      getJobLevelsSync: vi.fn(),
      upsertJobLevel: vi.fn(),
      deleteJobLevel: vi.fn(),
      resetDefaults: vi.fn(),
      getRateForLevelSync: vi.fn(),
    },
  };
});

describe('jobLevelController', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('resolveJobLevelDepartment', () => {
    it('resolves explicit TECHNICAL, CONTENT, and LOGISTICS departments', () => {
      expect(resolveJobLevelDepartment('TECHNICAL')).toBe('TECHNICAL');
      expect(resolveJobLevelDepartment('CONTENT')).toBe('CONTENT');
      expect(resolveJobLevelDepartment('LOGISTICS')).toBe('LOGISTICS');
    });

    it('falls back to assignment role when job department is ALL', () => {
      expect(resolveJobLevelDepartment('ALL', 'CONTENT')).toBe('CONTENT');
      expect(resolveJobLevelDepartment('ALL', 'Biên tập / MC')).toBe('CONTENT');
      expect(resolveJobLevelDepartment('ALL', 'Hậu cần sự kiện')).toBe('LOGISTICS');
      expect(resolveJobLevelDepartment('ALL', 'Quay phim')).toBe('TECHNICAL');
      expect(resolveJobLevelDepartment('ALL')).toBe('TECHNICAL');
    });
  });

  describe('getJobLevels', () => {
    it('returns list of job level settings from repository', async () => {
      const mockLevels = [
        { department: 'TECHNICAL', code: 'LEVEL_1', name: 'Level 1', defaultPay: 300000, isActive: true },
        { department: 'CONTENT', code: 'LEVEL_1', name: 'Level 1', defaultPay: 250000, isActive: true },
      ];
      vi.mocked(jobLevelRepository.findJobLevels).mockResolvedValue(mockLevels as any);

      const result = await jobLevelController.getJobLevels();
      expect(result).toEqual(mockLevels);
      expect(jobLevelRepository.findJobLevels).toHaveBeenCalledTimes(1);
    });
  });

  describe('getJobLevelsSync', () => {
    it('calls getJobLevelsSync on repository with optional department', () => {
      const mockLevels = [{ department: 'CONTENT', code: 'LEVEL_1', name: 'Level 1', defaultPay: 250000 }];
      vi.mocked(jobLevelRepository.getJobLevelsSync).mockReturnValue(mockLevels as any);

      const result = jobLevelController.getJobLevelsSync('CONTENT');
      expect(result).toEqual(mockLevels);
      expect(jobLevelRepository.getJobLevelsSync).toHaveBeenCalledWith('CONTENT');
    });
  });

  describe('getRateForLevelSync', () => {
    it('delegates rate lookup to repository with code, department, and fallbackRole', () => {
      vi.mocked(jobLevelRepository.getRateForLevelSync).mockReturnValue(250000);

      const rate = jobLevelController.getRateForLevelSync('LEVEL_1', 'CONTENT', 'MC');
      expect(rate).toBe(250000);
      expect(jobLevelRepository.getRateForLevelSync).toHaveBeenCalledWith('LEVEL_1', 'CONTENT', 'MC');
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

    it('sanitizes code, department, and default fields before saving', async () => {
      vi.mocked(jobLevelRepository.upsertJobLevel).mockImplementation(async (setting) => setting);

      const result = await jobLevelController.saveJobLevel({
        department: 'CONTENT',
        code: '  level_vip  ',
        name: '  Cấp VIP Content  ',
        defaultPay: 450000,
        description: '  Mô tả VIP  ',
      });

      expect(result.department).toBe('CONTENT');
      expect(result.code).toBe('LEVEL_VIP');
      expect(result.name).toBe('Cấp VIP Content');
      expect(result.defaultPay).toBe(450000);
      expect(result.description).toBe('Mô tả VIP');
      expect(result.isActive).toBe(true);
      expect(jobLevelRepository.upsertJobLevel).toHaveBeenCalledWith(
        expect.objectContaining({
          department: 'CONTENT',
          code: 'LEVEL_VIP',
          name: 'Cấp VIP Content',
          defaultPay: 450000,
        })
      );
    });
  });

  describe('deleteJobLevel', () => {
    it('prevents deletion of default system level LEVEL_1', async () => {
      await expect(jobLevelController.deleteJobLevel('LEVEL_1', 'CONTENT')).rejects.toThrow(
        'Không thể xóa 3 cấp độ mặc định của hệ thống!'
      );
      expect(jobLevelRepository.deleteJobLevel).not.toHaveBeenCalled();
    });

    it('prevents deletion of default system level LEVEL_2', async () => {
      await expect(jobLevelController.deleteJobLevel('LEVEL_2', 'LOGISTICS')).rejects.toThrow(
        'Không thể xóa 3 cấp độ mặc định của hệ thống!'
      );
    });

    it('prevents deletion of default system level OTHER', async () => {
      await expect(jobLevelController.deleteJobLevel('OTHER', 'TECHNICAL')).rejects.toThrow(
        'Không thể xóa 3 cấp độ mặc định của hệ thống!'
      );
    });

    it('allows deleting custom level in a specific department', async () => {
      vi.mocked(jobLevelRepository.deleteJobLevel).mockResolvedValue(undefined);

      await jobLevelController.deleteJobLevel('CUSTOM_LEVEL', 'CONTENT');
      expect(jobLevelRepository.deleteJobLevel).toHaveBeenCalledWith('CUSTOM_LEVEL', 'CONTENT');
    });
  });

  describe('resetDefaults', () => {
    it('calls repository resetDefaults for a specific department', async () => {
      vi.mocked(jobLevelRepository.resetDefaults).mockResolvedValue([]);

      await jobLevelController.resetDefaults('CONTENT');
      expect(jobLevelRepository.resetDefaults).toHaveBeenCalledWith('CONTENT');
    });
  });
});
