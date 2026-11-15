import { describe, it, expect, vi, beforeEach } from 'vitest';
import { jobController, normalizeJobTitle } from './jobController';
import { jobRepository } from '../models/repositories/jobRepository';
import { AppError } from '../core/errors';

vi.mock('../models/repositories/jobRepository', () => ({
  jobRepository: {
    findJobs: vi.fn(),
    findCampaigns: vi.fn(),
    insertCampaign: vi.fn(),
    deleteCampaignById: vi.fn(),
    insertJob: vi.fn(),
    updateJobById: vi.fn(),
    deleteJobById: vi.fn(),
    insertAssignment: vi.fn(),
    updateAssignmentById: vi.fn(),
    deleteAssignmentById: vi.fn(),
    findDeliverablesByJob: vi.fn(),
    insertDeliverable: vi.fn(),
    updateDeliverableById: vi.fn(),
    deleteDeliverableById: vi.fn(),
    assignDeviceToJob: vi.fn(),
    findDeviceAssignmentsByJob: vi.fn(),
    removeDeviceAssignment: vi.fn(),
  },
}));

describe('jobController', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('normalizeJobTitle', () => {
    it('normalizes accents, spaces, and casing', () => {
      expect(normalizeJobTitle('  Lễ Khai Giảng 2026  ')).toBe('le khai giang 2026');
      expect(normalizeJobTitle('lễ  khai   giảng 2026')).toBe('le khai giang 2026');
      expect(normalizeJobTitle('LE KHAI GIANG 2026')).toBe('le khai giang 2026');
    });
  });

  describe('createJob - Duplicate Prevention', () => {
    it('throws error when job title is empty', async () => {
      await expect(
        jobController.createJob({ title: '   ', date: '2026-11-14' })
      ).rejects.toThrow(AppError);
    });

    it('throws error when job date is empty', async () => {
      await expect(
        jobController.createJob({ title: 'Hội thảo Honda', date: '' })
      ).rejects.toThrow(AppError);
    });

    it('rejects creating a job when an active job with same normalized title exists on same date', async () => {
      vi.mocked(jobRepository.findJobs).mockResolvedValue([
        {
          id: 'job-1',
          title: 'Lễ Khai Giảng 2026',
          date: '2026-11-14',
          isActive: true,
          assignments: [],
          deviceAssignments: [],
        } as any,
      ]);

      await expect(
        jobController.createJob({
          title: '  le khai giang 2026  ',
          date: '2026-11-14',
        })
      ).rejects.toThrow(/đã tồn tại/);

      expect(jobRepository.insertJob).not.toHaveBeenCalled();
    });

    it('successfully creates job when title on that date is different', async () => {
      vi.mocked(jobRepository.findJobs).mockResolvedValue([
        {
          id: 'job-1',
          title: 'Lễ Khai Giảng 2026',
          date: '2026-11-14',
          isActive: true,
          assignments: [],
          deviceAssignments: [],
        } as any,
      ]);

      vi.mocked(jobRepository.insertJob).mockResolvedValue({
        id: 'job-2',
        title: 'Hội Thảo Honda',
        date: '2026-11-14',
        isActive: true,
      } as any);

      const result = await jobController.createJob({
        title: 'Hội Thảo Honda',
        date: '2026-11-14',
        location: 'Hội trường A',
      });

      expect(result.id).toBe('job-2');
      expect(jobRepository.insertJob).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Hội Thảo Honda',
          date: '2026-11-14',
          location: 'Hội trường A',
        })
      );
    });

    it('successfully creates job with same title if on a different date', async () => {
      vi.mocked(jobRepository.findJobs).mockResolvedValue([]);

      vi.mocked(jobRepository.insertJob).mockResolvedValue({
        id: 'job-3',
        title: 'Lễ Khai Giảng 2026',
        date: '2026-11-15',
        isActive: true,
      } as any);

      const result = await jobController.createJob({
        title: 'Lễ Khai Giảng 2026',
        date: '2026-11-15',
      });

      expect(result.id).toBe('job-3');
      expect(jobRepository.insertJob).toHaveBeenCalledTimes(1);
    });

    it('passes level and max_participants to jobRepository.insertJob', async () => {
      vi.mocked(jobRepository.findJobs).mockResolvedValue([]);

      vi.mocked(jobRepository.insertJob).mockResolvedValue({
        id: 'job-4',
        title: 'Chung kết Robocon',
        date: '2026-11-20',
        level: 'LEVEL_1',
        maxParticipants: 4,
        isActive: true,
      } as any);

      await jobController.createJob({
        title: 'Chung kết Robocon',
        date: '2026-11-20',
        level: 'LEVEL_1',
        maxParticipants: 4,
      });

      expect(jobRepository.insertJob).toHaveBeenCalledWith(
        expect.objectContaining({
          level: 'LEVEL_1',
          max_participants: 4,
        })
      );
    });
  });

  describe('Check-in / Check-out Timemark & Job Completion Gate', () => {
    it('blocks completing job when event check-in or check-out is missing', async () => {
      const assignment: any = {
        id: 'assign-1',
        jobId: 'job-1',
        userId: 'user-1',
        role: 'TECHNICAL',
        dailyPay: 0,
        status: 'PENDING',
      };

      const readiness = jobController.evaluateAssignmentCompletionReadiness(assignment, []);
      expect(readiness.canComplete).toBe(false);
      expect(readiness.missingReasons.length).toBe(2);

      await expect(jobController.completeAssignment(assignment, [])).rejects.toThrow(
        /Chưa đủ điều kiện hoàn thành Job/
      );
    });

    it('blocks completing job when user borrowed a device but has not checked in/out device with Timemark', async () => {
      const assignment: any = {
        id: 'assign-1',
        jobId: 'job-1',
        userId: 'user-1',
        role: 'TECHNICAL',
        dailyPay: 0,
        status: 'PENDING',
        checkInAt: '2026-11-15T08:00:00Z',
        checkInProofUrl: 'https://drive.google.com/checkin',
        checkOutAt: '2026-11-15T12:00:00Z',
        checkOutProofUrl: 'https://drive.google.com/checkout',
      };

      const deviceAssignments: any[] = [
        {
          id: 'da-1',
          jobId: 'job-1',
          deviceId: 'dev-1',
          operatorId: 'user-1',
          status: 'BORROWED',
          isActive: true,
        },
      ];

      const readiness = jobController.evaluateAssignmentCompletionReadiness(assignment, deviceAssignments);
      expect(readiness.hasEventCheckIn).toBe(true);
      expect(readiness.hasEventCheckOut).toBe(true);
      expect(readiness.allDevicesReady).toBe(false);
      expect(readiness.canComplete).toBe(false);

      await expect(jobController.completeAssignment(assignment, deviceAssignments)).rejects.toThrow(
        /Chưa Check-in nhận thiết bị/
      );
    });

    it('allows completing job when event check-in/out and device check-in/out Timemark are all completed', async () => {
      const assignment: any = {
        id: 'assign-1',
        jobId: 'job-1',
        userId: 'user-1',
        role: 'TECHNICAL',
        dailyPay: 0,
        status: 'PENDING',
        checkInAt: '2026-11-15T08:00:00Z',
        checkInProofUrl: 'https://drive.google.com/checkin',
        checkOutAt: '2026-11-15T12:00:00Z',
        checkOutProofUrl: 'https://drive.google.com/checkout',
      };

      const deviceAssignments: any[] = [
        {
          id: 'da-1',
          jobId: 'job-1',
          deviceId: 'dev-1',
          operatorId: 'user-1',
          status: 'RETURNED',
          checkInAt: '2026-11-15T07:50:00Z',
          checkInProofUrl: 'https://drive.google.com/dev-in',
          checkOutAt: '2026-11-15T12:10:00Z',
          checkOutProofUrl: 'https://drive.google.com/dev-out',
          isActive: true,
        },
      ];

      vi.mocked(jobRepository.updateAssignmentById).mockResolvedValue({
        ...assignment,
        status: 'APPROVED',
      });

      const res = await jobController.completeAssignment(assignment, deviceAssignments);
      expect(res.status).toBe('APPROVED');
      expect(jobRepository.updateAssignmentById).toHaveBeenCalledWith(
        'assign-1',
        expect.objectContaining({
          status: 'APPROVED',
          is_super_admin_override: false,
        })
      );
    });

    it('allows SUPER_ADMIN override even when Timemark proof is missing', async () => {
      const assignment: any = {
        id: 'assign-2',
        jobId: 'job-1',
        userId: 'user-2',
        role: 'MC',
        dailyPay: 0,
        status: 'PENDING',
      };

      vi.mocked(jobRepository.updateAssignmentById).mockResolvedValue({
        ...assignment,
        status: 'APPROVED',
        isSuperAdminOverride: true,
      });

      const res = await jobController.completeAssignment(assignment, [], {
        isSuperAdminOverride: true,
      });
      expect(res.status).toBe('APPROVED');
      expect(jobRepository.updateAssignmentById).toHaveBeenCalledWith(
        'assign-2',
        expect.objectContaining({
          status: 'APPROVED',
          is_super_admin_override: true,
        })
      );
    });
  });
});
