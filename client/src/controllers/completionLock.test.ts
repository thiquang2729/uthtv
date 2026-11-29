import { describe, it, expect, vi, beforeEach } from 'vitest';
import { isAssignmentCompleted, isUserLockedInJob, isOperatorDoneInJob } from '../core/assignmentLock';
import { jobController } from './jobController';
import { deviceController } from './deviceController';
import { jobRepository } from '../models/repositories/jobRepository';
import { deviceRepository } from '../models/repositories/deviceRepository';

vi.mock('../models/repositories/jobRepository', () => ({
  jobRepository: {
    findAssignmentById: vi.fn(),
    updateAssignmentById: vi.fn(),
    deleteAssignmentById: vi.fn(),
  },
}));

vi.mock('../models/repositories/deviceRepository', () => ({
  deviceRepository: {
    findAssignmentById: vi.fn(),
    findJobAssignmentsForOperator: vi.fn(),
    findActiveBorrowedByDeviceId: vi.fn(),
    findActiveBorrowedByOperatorId: vi.fn(),
    insertAssignment: vi.fn(),
    updateAssignmentById: vi.fn(),
    updateDeviceById: vi.fn(),
    deleteAssignmentById: vi.fn(),
    insertMaintenanceLog: vi.fn(),
  },
}));

const LOCK_MSG = /đã ấn Hoàn thành Job/;

describe('Khóa thao tác sau khi ấn Hoàn thành Job', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('isAssignmentCompleted / isUserLockedInJob', () => {
    it('APPROVED hoặc COMPLETED hoặc có completedAt được coi là đã hoàn thành', () => {
      expect(isAssignmentCompleted({ status: 'APPROVED' })).toBe(true);
      expect(isAssignmentCompleted({ status: 'COMPLETED' })).toBe(true);
      expect(isAssignmentCompleted({ status: 'PENDING', completedAt: '2026-11-29T10:00:00Z' })).toBe(true);
      expect(isAssignmentCompleted({ status: 'PENDING' })).toBe(false);
      expect(isAssignmentCompleted({ status: 'REJECTED', completedAt: '2026-11-29T10:00:00Z' })).toBe(false);
      expect(isAssignmentCompleted(null)).toBe(false);
    });

    it('chỉ khóa khi mọi vai trò còn hiệu lực của người đó trong Job đều đã hoàn thành', () => {
      expect(isUserLockedInJob([{ userId: 'u1', status: 'APPROVED' }], 'u1')).toBe(true);
      expect(
        isUserLockedInJob(
          [
            { userId: 'u1', status: 'APPROVED' },
            { userId: 'u1', status: 'PENDING' },
          ],
          'u1'
        )
      ).toBe(false);
      expect(isUserLockedInJob([{ userId: 'u2', status: 'APPROVED' }], 'u1')).toBe(false);
      expect(isUserLockedInJob([], 'u1')).toBe(false);
    });

    it('isOperatorDoneInJob phát hiện bất kỳ phân công nào của nhân sự trong Job đã hoàn thành', () => {
      expect(isOperatorDoneInJob([{ userId: 'u1', status: 'APPROVED' }], 'u1')).toBe(true);
      expect(
        isOperatorDoneInJob(
          [
            { userId: 'u1', status: 'APPROVED' },
            { userId: 'u1', status: 'PENDING' },
          ],
          'u1'
        )
      ).toBe(true);
      expect(isOperatorDoneInJob([{ userId: 'u1', status: 'PENDING' }], 'u1')).toBe(false);
      expect(isOperatorDoneInJob([], 'u1')).toBe(false);
    });
  });

  describe('jobController', () => {
    it('chặn Check-in / Check-out / đổi ảnh khi phân công đã hoàn thành', async () => {
      vi.mocked(jobRepository.findAssignmentById).mockResolvedValue({ id: 'a1', status: 'APPROVED' } as any);

      await expect(jobController.checkInAssignment('a1', { proofUrl: 'https://x' })).rejects.toThrow(LOCK_MSG);
      await expect(jobController.checkOutAssignment('a1', { proofUrl: 'https://x' })).rejects.toThrow(LOCK_MSG);
      await expect(jobController.clearAssignmentProof('a1', 'CHECKIN')).rejects.toThrow(LOCK_MSG);
      expect(jobRepository.updateAssignmentById).not.toHaveBeenCalled();
    });

    it('vẫn cho phép Check-in khi phân công chưa hoàn thành', async () => {
      vi.mocked(jobRepository.findAssignmentById).mockResolvedValue({ id: 'a1', status: 'PENDING' } as any);
      vi.mocked(jobRepository.updateAssignmentById).mockResolvedValue({ id: 'a1' } as any);

      await jobController.checkInAssignment('a1', { proofUrl: 'https://x' });
      expect(jobRepository.updateAssignmentById).toHaveBeenCalled();
    });

    it('không cho ấn Hoàn thành Job lần nữa', async () => {
      await expect(
        jobController.completeAssignment({ id: 'a1', userId: 'u1', status: 'APPROVED' } as any, [])
      ).rejects.toThrow(LOCK_MSG);
    });

    it('không cho tự rời Job sau khi đã hoàn thành', async () => {
      vi.mocked(jobRepository.findAssignmentById).mockResolvedValue({ id: 'a1', status: 'APPROVED' } as any);

      await expect(jobController.removeAssignment('a1', { selfLeave: true })).rejects.toThrow(LOCK_MSG);
      expect(jobRepository.deleteAssignmentById).not.toHaveBeenCalled();
    });
  });

  describe('deviceController', () => {
    const lockedDa = { id: 'da1', jobId: 'j1', operatorId: 'u1', deviceId: 'd1', status: 'BORROWED' };

    beforeEach(() => {
      vi.mocked(deviceRepository.findJobAssignmentsForOperator).mockResolvedValue([
        { userId: 'u1', status: 'APPROVED', isActive: true },
      ]);
    });

    it('chặn chọn thêm thiết bị trong Job đã hoàn thành', async () => {
      await expect(
        deviceController.assignDevice({ jobId: 'j1', operatorId: 'u1', deviceId: 'd1' })
      ).rejects.toThrow(LOCK_MSG);
      expect(deviceRepository.insertAssignment).not.toHaveBeenCalled();
    });

    it('chặn mượn thiết bị khi nhân sự có completedAt hoặc có vai trò đã hoàn thành trong Job', async () => {
      vi.mocked(deviceRepository.findJobAssignmentsForOperator).mockResolvedValue([
        { userId: 'u1', status: 'PENDING', completedAt: '2026-11-29T10:00:00Z', isActive: true },
        { userId: 'u1', status: 'PENDING', isActive: true },
      ]);

      await expect(
        deviceController.assignDevice({ jobId: 'j1', operatorId: 'u1', deviceId: 'd1' })
      ).rejects.toThrow(LOCK_MSG);
      expect(deviceRepository.insertAssignment).not.toHaveBeenCalled();
    });

    it('chặn Check-in nhận máy, gỡ máy và xóa ảnh thiết bị', async () => {
      vi.mocked(deviceRepository.findAssignmentById).mockResolvedValue(lockedDa as any);

      await expect(deviceController.checkInDevice('da1', { proofUrl: 'https://x' })).rejects.toThrow(LOCK_MSG);
      await expect(deviceController.unassignDevice('da1')).rejects.toThrow(LOCK_MSG);
      await expect(deviceController.clearDeviceAssignmentProof('da1', 'CHECKIN')).rejects.toThrow(LOCK_MSG);
      expect(deviceRepository.updateAssignmentById).not.toHaveBeenCalled();
      expect(deviceRepository.deleteAssignmentById).not.toHaveBeenCalled();
    });

    it('chặn đổi ảnh trả máy khi máy đã trả và Job đã hoàn thành', async () => {
      vi.mocked(deviceRepository.findAssignmentById).mockResolvedValue({ ...lockedDa, status: 'RETURNED' } as any);

      await expect(
        deviceController.returnDevice('da1', { checkOutProofUrl: 'https://new' })
      ).rejects.toThrow(LOCK_MSG);
      expect(deviceRepository.updateAssignmentById).not.toHaveBeenCalled();
    });
  });
});
