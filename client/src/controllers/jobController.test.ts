import type { Job } from '../models/entities';
import { jobEditValues } from '../utils/jobEdit';
import { payrollRepository } from '../models/repositories/payrollRepository';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  jobController,
  normalizeJobTitle,
  checkUserUsesPersonalDevice,
  calculateJobPayWithDeviceAllowance,
  PERSONAL_DEVICE_BONUS_RATE,
  isLogisticsRole,
  hasJobCompletedCrew,
  isJobPastDate,
} from './jobController';
import { jobRepository } from '../models/repositories/jobRepository';
import { AppError } from '../core/errors';

vi.mock('../models/repositories/payrollRepository', () => ({
  payrollRepository: { isPeriodLockedRpc: vi.fn() },
}));

vi.mock('../models/repositories/jobRepository', () => ({
  jobRepository: {
    findJobs: vi.fn(),
    findJobById: vi.fn(),
    findCampaigns: vi.fn(),
    insertCampaign: vi.fn(),
    deleteCampaignById: vi.fn(),
    insertJob: vi.fn(),
    updateJobById: vi.fn(),
    deleteJobById: vi.fn(),
    insertAssignment: vi.fn(),
    findAssignmentById: vi.fn(),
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

  describe('editJobDetails', () => {
    const job: Job = {
      id: 'job-1', date: '2027-01-04', title: 'Lễ khai mạc', shiftTime: 'Từ 13:30',
      location: 'Sân vận động', description: 'Quay phim', maxParticipants: 3,
      status: 'PUBLISHED', deviceAssignments: [],
      assignments: ['a', 'b'].map(userId => ({
        id: userId, jobId: 'job-1', userId, dailyPay: 0, role: 'Quay', status: 'PENDING',
      })),
    };
    const draft = jobEditValues(job);
    beforeEach(() => {
      vi.mocked(payrollRepository.isPeriodLockedRpc).mockResolvedValue(false);
      vi.mocked(jobRepository.findJobs).mockResolvedValue([job]);
      vi.mocked(jobRepository.updateJobById).mockResolvedValue(job);
    });

    it('skips saving an unchanged job', async () => {
      expect(draft.startTime).toBe('13:30');
      expect(draft.endTime).toBe('');
      expect(await jobController.editJobDetails(job, draft)).toBe(false);
      expect(jobRepository.updateJobById).not.toHaveBeenCalled();
    });

    it('edits the same job without overwriting crew, level, status or time', async () => {
      await jobController.editJobDetails(job, { ...draft, title: 'LỄ KHAI MẠC', description: '' });
      const [id, payload] = vi.mocked(jobRepository.updateJobById).mock.calls[0];
      expect(id).toBe(job.id);
      expect(JSON.parse(JSON.stringify(payload))).toEqual({ title: 'LỄ KHAI MẠC', description: null });
    });

    it('moves a job and saves its overnight schedule', async () => {
      await jobController.editJobDetails(job, {
        ...draft, date: '2027-02-02', endDate: '2027-02-03', endTime: '01:00',
      });
      expect(jobRepository.findJobs).toHaveBeenCalledWith({ date: '2027-02-02' });
      expect(jobRepository.updateJobById).toHaveBeenCalledWith(job.id, expect.objectContaining({
        date: '2027-02-02', end_date: '2027-02-03', shift_time: '13:30 - 01:00 · Đến 03/02/2027',
      }));
    });

    it.each([1, 2])('blocks moving from or to a locked month (%i)', async month => {
      vi.mocked(payrollRepository.isPeriodLockedRpc).mockImplementation(async m => m === month);
      await expect(jobController.editJobDetails(job, {
        ...draft, date: '2027-02-02', endDate: '2027-02-02',
      })).rejects.toThrow(/đã khóa/);
      expect(jobRepository.updateJobById).not.toHaveBeenCalled();
    });

    it('blocks duplicate titles on the same day', async () => {
      vi.mocked(jobRepository.findJobs).mockResolvedValue([{ ...job, id: 'other' }]);
      await expect(jobController.editJobDetails(job, { ...draft, title: 'le khai mac' }))
        .rejects.toThrow(/cùng tên/);
      expect(jobRepository.updateJobById).not.toHaveBeenCalled();
    });

    it('rejects invalid times and capacity below active headcount', async () => {
      await expect(jobController.editJobDetails(job, { ...draft, endTime: '12:30' }))
        .rejects.toThrow(/Giờ kết thúc/);
      await expect(jobController.editJobDetails(job, { ...draft, maxParticipants: '1' }))
        .rejects.toThrow(/2 người/);
      expect(jobRepository.updateJobById).not.toHaveBeenCalled();
    });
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
          end_date: null,
        })
      );
    });

    it('MED-04: passes end_date to insertJob and updateJobById when provided', async () => {
      vi.mocked(jobRepository.findJobs).mockResolvedValue([]);
      vi.mocked(jobRepository.insertJob).mockResolvedValue({
        id: 'job-multi',
        title: 'Hội trại 2 ngày',
        date: '2026-12-26',
        endDate: '2026-12-27',
        isActive: true,
      } as any);

      await jobController.createJob({
        title: 'Hội trại 2 ngày',
        date: '2026-12-26',
        endDate: '2026-12-27',
        shiftTime: '07:00 - 17:00',
      });

      expect(jobRepository.insertJob).toHaveBeenCalledWith(
        expect.objectContaining({
          date: '2026-12-26',
          end_date: '2026-12-27',
        })
      );

      vi.mocked(jobRepository.updateJobById).mockResolvedValue({ id: 'job-multi' } as any);
      await jobController.updateJob('job-multi', { endDate: '2026-12-28' });
      expect(jobRepository.updateJobById).toHaveBeenCalledWith(
        'job-multi',
        expect.objectContaining({ end_date: '2026-12-28' })
      );
    });

    it('CRIT-02: rejects dangerous SVG data URLs and javascript: links during check-in/check-out', async () => {
      await expect(
        jobController.checkInAssignment('a-1', {
          proofUrl: 'data:image/svg+xml;base64,PHN2ZyBvbmxvYWQ9ImFsZXJ0KDEpIj48L3N2Zz4=',
        })
      ).rejects.toThrow(/không hợp lệ hoặc không an toàn/);

      await expect(
        jobController.checkOutAssignment('a-1', {
          proofUrl: 'javascript:alert(1)',
        })
      ).rejects.toThrow(/không hợp lệ hoặc không an toàn/);

      expect(jobRepository.updateAssignmentById).not.toHaveBeenCalled();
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

    it('automatically assigns daily_pay based on jobLevel when dailyPay is 0', async () => {
      const assignment: any = {
        id: 'assign-rate',
        jobId: 'job-1',
        userId: 'user-3',
        role: 'CAMERA',
        dailyPay: 0,
        status: 'PENDING',
      };

      vi.mocked(jobRepository.updateAssignmentById).mockResolvedValue({
        ...assignment,
        status: 'APPROVED',
        dailyPay: 300000,
        isSuperAdminOverride: true,
      });

      const res = await jobController.completeAssignment(assignment, [], {
        isSuperAdminOverride: true,
        jobLevel: 'LEVEL_1',
      });
      expect(res.status).toBe('APPROVED');
      expect(jobRepository.updateAssignmentById).toHaveBeenCalledWith(
        'assign-rate',
        expect.objectContaining({
          status: 'APPROVED',
          daily_pay: 300000,
        })
      );
    });

    it('automatically increases level pay by 15% on completion when user used personal device', async () => {
      const assignment: any = {
        id: 'assign-personal',
        jobId: 'job-1',
        userId: 'user-4',
        role: 'CAMERA',
        dailyPay: 0,
        status: 'PENDING',
      };

      const devAssignments: any[] = [
        {
          id: 'da-1',
          operatorId: 'user-4',
          isActive: true,
          ownershipType: 'PERSONAL',
        },
      ];

      vi.mocked(jobRepository.updateAssignmentById).mockResolvedValue({
        ...assignment,
        status: 'APPROVED',
        dailyPay: 345000,
        isSuperAdminOverride: true,
      });

      const res = await jobController.completeAssignment(assignment, devAssignments, {
        isSuperAdminOverride: true,
        jobLevel: 'LEVEL_1',
      });
      expect(res.status).toBe('APPROVED');
      expect(jobRepository.updateAssignmentById).toHaveBeenCalledWith(
        'assign-personal',
        expect.objectContaining({
          status: 'APPROVED',
          daily_pay: 345000, // 300.000 + 15% = 345.000
        })
      );
    });

    it('applies department-specific job level rate when CONTENT and TECHNICAL have different rates', async () => {
      const { jobLevelController } = await import('./jobLevelController');
      const spy = vi
        .spyOn(jobLevelController, 'getRateForLevelSync')
        .mockImplementation((level, dept) => {
          if (level === 'LEVEL_1' && dept === 'CONTENT') return 250000;
          if (level === 'LEVEL_1' && dept === 'TECHNICAL') return 350000;
          return 200000;
        });

      const contentAssign: any = {
        id: 'assign-content',
        jobId: 'job-content',
        userId: 'user-c1',
        role: 'CONTENT',
        dailyPay: 0,
        status: 'PENDING',
      };

      vi.mocked(jobRepository.updateAssignmentById).mockResolvedValue({
        ...contentAssign,
        status: 'APPROVED',
        dailyPay: 250000,
      });

      await jobController.completeAssignment(contentAssign, [], {
        isSuperAdminOverride: true,
        jobLevel: 'LEVEL_1',
        jobDepartment: 'CONTENT',
      });

      expect(spy).toHaveBeenCalledWith('LEVEL_1', 'CONTENT', 'CONTENT');
      expect(jobRepository.updateAssignmentById).toHaveBeenCalledWith(
        'assign-content',
        expect.objectContaining({
          status: 'APPROVED',
          daily_pay: 250000,
        })
      );

      spy.mockRestore();
    });
  });

  describe('Personal device allowance helper logic', () => {
    it('checkUserUsesPersonalDevice returns true when operator has personal device assignment', () => {
      const devAssignments: any[] = [
        { operatorId: 'user-1', isActive: true, ownershipType: 'PERSONAL' },
        { operatorId: 'user-2', isActive: true, ownershipType: 'UTH_MEDIA' },
      ];
      expect(checkUserUsesPersonalDevice('user-1', devAssignments)).toBe(true);
      expect(checkUserUsesPersonalDevice('user-2', devAssignments)).toBe(false);
      expect(checkUserUsesPersonalDevice('user-3', devAssignments)).toBe(false);
    });

    it('checkUserUsesPersonalDevice detects device.ownership === "PERSONAL"', () => {
      const devAssignments: any[] = [
        { operatorId: 'user-1', isActive: true, device: { ownership: 'PERSONAL' } },
      ];
      expect(checkUserUsesPersonalDevice('user-1', devAssignments)).toBe(true);
    });

    it('calculateJobPayWithDeviceAllowance increases pay by 15% when personal device is used', () => {
      expect(calculateJobPayWithDeviceAllowance(300000, true)).toBe(345000);
      expect(calculateJobPayWithDeviceAllowance(200000, true)).toBe(230000);
      expect(calculateJobPayWithDeviceAllowance(150000, true)).toBe(172500);
      expect(calculateJobPayWithDeviceAllowance(300000, false)).toBe(300000);
      expect(calculateJobPayWithDeviceAllowance(0, true)).toBe(0);
      expect(PERSONAL_DEVICE_BONUS_RATE).toBe(0.15);
    });

    it('isLogisticsRole correctly identifies logistics roles and excludes other roles', () => {
      expect(isLogisticsRole('LOGISTICS')).toBe(true);
      expect(isLogisticsRole('logistics')).toBe(true);
      expect(isLogisticsRole('Hậu cần')).toBe(true);
      expect(isLogisticsRole('Hậu Cần / Sản Xuất')).toBe(true);
      expect(isLogisticsRole('Hau can truong quay')).toBe(true);

      expect(isLogisticsRole('TECHNICAL')).toBe(false);
      expect(isLogisticsRole('MC')).toBe(false);
      expect(isLogisticsRole('CONTENT')).toBe(false);
      expect(isLogisticsRole('DESIGN')).toBe(false);
      expect(isLogisticsRole('')).toBe(false);
      expect(isLogisticsRole(null)).toBe(false);
      expect(isLogisticsRole(undefined)).toBe(false);
    });
  });

  describe('hasJobCompletedCrew and deleteJob restrictions', () => {
    it('hasJobCompletedCrew returns true if any assignment has status APPROVED', () => {
      const job: any = {
        id: 'job-1',
        assignments: [
          { id: 'a-1', status: 'PENDING', isActive: true },
          { id: 'a-2', status: 'APPROVED', isActive: true },
        ],
      };
      expect(hasJobCompletedCrew(job)).toBe(true);
    });

    it('hasJobCompletedCrew returns true if any assignment has completedAt', () => {
      const job: any = {
        id: 'job-1',
        assignments: [
          { id: 'a-1', status: 'PENDING', completedAt: '2026-11-26T10:00:00Z', isActive: true },
        ],
      };
      expect(hasJobCompletedCrew(job)).toBe(true);
    });

    it('hasJobCompletedCrew returns true if job status itself is COMPLETED or APPROVED', () => {
      expect(hasJobCompletedCrew({ status: 'COMPLETED' })).toBe(true);
      expect(hasJobCompletedCrew({ status: 'APPROVED' })).toBe(true);
      expect(hasJobCompletedCrew({ status: 'completed' })).toBe(true);
    });

    it('hasJobCompletedCrew returns false if no assignments are approved or job is null', () => {
      expect(hasJobCompletedCrew(null)).toBe(false);
      expect(hasJobCompletedCrew(undefined)).toBe(false);
      expect(hasJobCompletedCrew({ id: 'job-2', assignments: [] } as any)).toBe(false);
      expect(
        hasJobCompletedCrew({
          id: 'job-3',
          assignments: [
            { id: 'a-1', status: 'PENDING', isActive: true },
            { id: 'a-2', status: 'REJECTED', isActive: true },
          ],
        } as any)
      ).toBe(false);
      // Inactive approved assignment should not block
      expect(
        hasJobCompletedCrew({
          id: 'job-4',
          assignments: [{ id: 'a-1', status: 'APPROVED', isActive: false }],
        } as any)
      ).toBe(false);
    });

    it('deleteJob throws error when job has completed assignments', async () => {
      const completedJob: any = {
        id: 'job-completed',
        assignments: [{ id: 'a-1', status: 'APPROVED', isActive: true }],
      };

      await expect(jobController.deleteJob('job-completed', completedJob)).rejects.toThrow(
        'Không thể xóa Job vì đã có nhân sự hoàn thành công việc!'
      );
      expect(jobRepository.deleteJobById).not.toHaveBeenCalled();
    });

    it('deleteJob allows deletion when job has no completed assignments', async () => {
      const pendingJob: any = {
        id: 'job-pending',
        assignments: [{ id: 'a-1', status: 'PENDING', isActive: true }],
      };

      vi.mocked(jobRepository.deleteJobById).mockResolvedValue(undefined);

      await expect(jobController.deleteJob('job-pending', pendingJob)).resolves.not.toThrow();
      expect(jobRepository.deleteJobById).toHaveBeenCalledWith('job-pending');
    });
  });

  describe('clearAssignmentProof', () => {
    it('clears check-in proof and resets check_in fields to null', async () => {
      vi.mocked(jobRepository.updateAssignmentById).mockResolvedValue({ id: 'a-1' } as any);

      await jobController.clearAssignmentProof('a-1', 'CHECKIN');

      expect(jobRepository.updateAssignmentById).toHaveBeenCalledWith('a-1', {
        check_in_at: null,
        check_in_location: null,
        check_in_proof_url: null,
      });
    });

    it('clears check-out proof and resets check_out fields to null', async () => {
      vi.mocked(jobRepository.updateAssignmentById).mockResolvedValue({ id: 'a-1' } as any);

      await jobController.clearAssignmentProof('a-1', 'CHECKOUT');

      expect(jobRepository.updateAssignmentById).toHaveBeenCalledWith('a-1', {
        check_out_at: null,
        check_out_location: null,
        check_out_proof_url: null,
      });
    });

    it('throws error when assignmentId is missing', async () => {
      await expect(jobController.clearAssignmentProof('', 'CHECKIN')).rejects.toThrow(
        'Thiếu mã phân công công việc!'
      );
    });

    it('throws error when type is invalid', async () => {
      await expect(jobController.clearAssignmentProof('a-1', 'OTHER' as any)).rejects.toThrow(
        'Loại minh chứng không hợp lệ!'
      );
    });
  });

  describe('completeJob & assignUser validation', () => {
    it('completeJob marks job as COMPLETED or PUBLISHED', async () => {
      vi.mocked(jobRepository.updateJobById).mockResolvedValue({ id: 'job-1', status: 'COMPLETED' } as any);
      const res = await jobController.completeJob('job-1', true);
      expect(jobRepository.updateJobById).toHaveBeenCalledWith('job-1', { status: 'COMPLETED' });

      await jobController.completeJob('job-1', false);
      expect(jobRepository.updateJobById).toHaveBeenCalledWith('job-1', { status: 'PUBLISHED' });
    });

    it('assignUser throws when Job has status COMPLETED', async () => {
      vi.mocked(jobRepository.findJobById).mockResolvedValue({
        id: 'job-done',
        title: 'Sự kiện bế mạc',
        status: 'COMPLETED',
        date: '2026-12-01',
      } as any);

      await expect(
        jobController.assignUser('job-done', { userId: 'u-1', role: 'TECHNICAL' })
      ).rejects.toThrow('Job này đã hoàn thành (Xong Job), không thể nhận thêm nhân sự tham gia!');
    });

    it('assignUser throws when Job date has passed', async () => {
      vi.mocked(jobRepository.findJobById).mockResolvedValue({
        id: 'job-past',
        title: 'Sự kiện hôm qua',
        status: 'PUBLISHED',
        date: '2020-01-01',
        endDate: '2020-01-01',
      } as any);

      await expect(
        jobController.assignUser('job-past', { userId: 'u-1', role: 'TECHNICAL' })
      ).rejects.toThrow('Job này đã qua ngày thực hiện, không thể nhận thêm nhân sự tham gia!');
    });

    it('assignUser throws when Job date is an expired ISO timestamp string', async () => {
      vi.mocked(jobRepository.findJobById).mockResolvedValue({
        id: 'job-past-iso',
        title: 'Sự kiện cũ dạng ISO',
        status: 'PUBLISHED',
        date: '2020-05-10T00:00:00.000Z',
      } as any);

      await expect(
        jobController.assignUser('job-past-iso', { userId: 'u-1', role: 'TECHNICAL' })
      ).rejects.toThrow('Job này đã qua ngày thực hiện, không thể nhận thêm nhân sự tham gia!');
    });

    it('assignUser fails closed when target Job cannot be found or is inactive', async () => {
      vi.mocked(jobRepository.findJobById).mockResolvedValue(null);

      await expect(
        jobController.assignUser('job-missing', { userId: 'u-1', role: 'TECHNICAL' })
      ).rejects.toThrow('Job không tồn tại hoặc đã bị xóa, không thể nhận thêm nhân sự tham gia!');

      vi.mocked(jobRepository.findJobById).mockResolvedValue({
        id: 'job-inactive',
        title: 'Sự kiện đã xóa',
        status: 'PUBLISHED',
        date: '2099-12-31',
        isActive: false,
      } as any);

      await expect(
        jobController.assignUser('job-inactive', { userId: 'u-1', role: 'TECHNICAL' })
      ).rejects.toThrow('Job không tồn tại hoặc đã bị xóa, không thể nhận thêm nhân sự tham gia!');
      expect(jobRepository.insertAssignment).not.toHaveBeenCalled();
    });

    it('isJobPastDate handles same-day, past-day, and multi-day jobs accurately', () => {
      expect(isJobPastDate({ date: '2026-12-18' }, '2026-12-19')).toBe(true);
      expect(isJobPastDate({ date: '2026-12-19' }, '2026-12-19')).toBe(false);
      expect(isJobPastDate({ date: '2026-12-18', endDate: '2026-12-19' }, '2026-12-19')).toBe(false);
      expect(isJobPastDate({ date: '2026-12-17', endDate: '2026-12-18' }, '2026-12-19')).toBe(true);
      expect(isJobPastDate({ date: '2026-12-18T17:00:00.000Z' }, '2026-12-19')).toBe(true);
    });

    it('assignUser succeeds when Job is active and not expired', async () => {
      vi.mocked(jobRepository.findJobById).mockResolvedValue({
        id: 'job-active',
        title: 'Sự kiện ngày mai',
        status: 'PUBLISHED',
        date: '2099-12-31',
        endDate: '2099-12-31',
      } as any);
      vi.mocked(jobRepository.insertAssignment).mockResolvedValue({ id: 'a-new', role: 'TECHNICAL' } as any);

      const res = await jobController.assignUser('job-active', {
        userId: 'u-1',
        role: 'TECHNICAL',
        dailyPay: 150000,
      });

      expect(jobRepository.insertAssignment).toHaveBeenCalledWith({
        job_id: 'job-active',
        user_id: 'u-1',
        role: 'TECHNICAL',
        role_title: null,
        daily_pay: 150000,
        status: 'APPROVED',
      });
      expect(res.id).toBe('a-new');
    });
  });

  describe('updateJobLevel', () => {
    it('updates job level and recalculates daily_pay for active assignments (including +15% personal device)', async () => {
      vi.mocked(jobRepository.updateJobById).mockResolvedValue({
        id: 'job-self-1',
        level: 'LEVEL_1',
        department: 'TECHNICAL',
      } as any);
      vi.mocked(jobRepository.updateAssignmentById).mockResolvedValue({} as any);

      const job: any = {
        id: 'job-self-1',
        level: 'OTHER',
        department: 'TECHNICAL',
        assignments: [
          {
            id: 'a-1',
            userId: 'u-1',
            role: 'TECHNICAL',
            dailyPay: 150000,
            status: 'APPROVED',
            isActive: true,
          },
          {
            id: 'a-2',
            userId: 'u-2',
            role: 'TECHNICAL',
            dailyPay: 172500,
            status: 'PENDING',
            isActive: true,
          },
          {
            id: 'a-rejected',
            userId: 'u-3',
            role: 'TECHNICAL',
            dailyPay: 150000,
            status: 'REJECTED',
            isActive: true,
          },
        ],
        deviceAssignments: [
          {
            id: 'da-1',
            operatorId: 'u-2',
            ownershipType: 'PERSONAL',
            isActive: true,
          },
        ],
      };

      const result = await jobController.updateJobLevel(job, 'LEVEL_1');

      expect(jobRepository.updateJobById).toHaveBeenCalledWith('job-self-1', {
        level: 'LEVEL_1',
      });
      expect(jobRepository.updateAssignmentById).toHaveBeenCalledTimes(2);
      expect(jobRepository.updateAssignmentById).toHaveBeenCalledWith('a-1', {
        daily_pay: 300000,
      });
      expect(jobRepository.updateAssignmentById).toHaveBeenCalledWith('a-2', {
        daily_pay: 345000,
      });
      expect(result.updatedAssignmentsCount).toBe(2);
    });

    it('rejects empty job level', async () => {
      await expect(
        jobController.updateJobLevel({ id: 'job-1', level: 'OTHER' } as any, '   ')
      ).rejects.toThrow(/không được để trống/);
      expect(jobRepository.updateJobById).not.toHaveBeenCalled();
    });
  });

  describe('completeJobWithCrew', () => {
    it('completes all pending active assignments and marks the job COMPLETED', async () => {
      vi.mocked(jobRepository.updateAssignmentById).mockResolvedValue({
        status: 'APPROVED',
      } as any);
      vi.mocked(jobRepository.updateJobById).mockResolvedValue({
        id: 'job-bulk-1',
        status: 'COMPLETED',
      } as any);

      const job: any = {
        id: 'job-bulk-1',
        level: 'LEVEL_1',
        department: 'TECHNICAL',
        assignments: [
          {
            id: 'a-pending-ready',
            userId: 'u-1',
            role: 'TECHNICAL',
            dailyPay: 0,
            status: 'PENDING',
            isActive: true,
            checkInAt: '2026-12-31T08:00:00Z',
            checkInProofUrl: 'https://drive.google.com/in',
            checkOutAt: '2026-12-31T10:00:00Z',
            checkOutProofUrl: 'https://drive.google.com/out',
          },
          {
            id: 'a-pending-missing-proof',
            userId: 'u-2',
            role: 'TECHNICAL',
            dailyPay: 0,
            status: 'PENDING',
            isActive: true,
          },
          {
            id: 'a-already-done',
            userId: 'u-3',
            role: 'TECHNICAL',
            dailyPay: 300000,
            status: 'APPROVED',
            completedAt: '2026-12-31T10:05:00Z',
            isActive: true,
          },
          {
            id: 'a-rejected',
            userId: 'u-4',
            role: 'TECHNICAL',
            dailyPay: 0,
            status: 'REJECTED',
            isActive: true,
          },
        ],
        deviceAssignments: [
          {
            id: 'da-personal',
            operatorId: 'u-2',
            ownershipType: 'PERSONAL',
            isActive: true,
          },
        ],
      };

      const result = await jobController.completeJobWithCrew(job);

      expect(result.completedCrewCount).toBe(2);
      expect(jobRepository.updateAssignmentById).toHaveBeenCalledTimes(2);
      expect(jobRepository.updateAssignmentById).toHaveBeenCalledWith(
        'a-pending-ready',
        expect.objectContaining({
          status: 'APPROVED',
          daily_pay: 300000,
          is_super_admin_override: false,
        })
      );
      expect(jobRepository.updateAssignmentById).toHaveBeenCalledWith(
        'a-pending-missing-proof',
        expect.objectContaining({
          status: 'APPROVED',
          daily_pay: 345000,
          is_super_admin_override: true,
        })
      );
      expect(jobRepository.updateJobById).toHaveBeenCalledWith('job-bulk-1', {
        status: 'COMPLETED',
      });
    });
  });
});
