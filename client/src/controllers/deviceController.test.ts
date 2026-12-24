import { describe, it, expect, vi, beforeEach } from 'vitest';
import dayjs from 'dayjs';
import { deviceController, generateAutoDeviceCode } from './deviceController';
import { deviceRepository } from '../models/repositories/deviceRepository';

vi.mock('../models/repositories/deviceRepository', () => ({
  deviceRepository: {
    findAllDevices: vi.fn(),
    insertDevice: vi.fn(),
    updateDeviceById: vi.fn(),
    deleteDeviceById: vi.fn(),
    findAllAssignments: vi.fn(),
    findAssignmentById: vi.fn(),
    findJobAssignmentsForOperator: vi.fn(),
    deleteAssignmentById: vi.fn(),
    findActiveBorrowedByDeviceId: vi.fn(),
    findActiveBorrowedByOperatorId: vi.fn(),
    insertAssignment: vi.fn(),
    updateAssignmentById: vi.fn(),
    findMaintenanceLogs: vi.fn(),
    insertMaintenanceLog: vi.fn(),
    updateMaintenanceLogById: vi.fn(),
    deleteMaintenanceLogById: vi.fn(),
  },
}));

describe('deviceController', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('generateAutoDeviceCode', () => {
    it('generates CAM prefix for CAMERA category', () => {
      const code = generateAutoDeviceCode('CAMERA', []);
      expect(code).toBe('CAM-01');
    });

    it('generates next incremented number from existing devices', () => {
      const code = generateAutoDeviceCode('CAMERA', [
        { code: 'CAM-01' },
        { code: 'CAM-03' },
      ]);
      expect(code).toBe('CAM-04');
    });

    it('handles custom categories with 3-letter prefix', () => {
      const code = generateAutoDeviceCode('LIGHTING', []);
      expect(code).toBe('LED-01');
    });

    it('avoids collision with existing codes', () => {
      const code = generateAutoDeviceCode('CAMERA', [
        { code: 'CAM-01' },
        { code: 'CAM-02' },
      ]);
      expect(code).toBe('CAM-03');
    });
  });

  describe('getAll', () => {
    it('calls deviceRepository.findAllDevices and returns list', async () => {
      const mockList = [{ id: 'd1', name: 'Sony FX3' }] as any;
      vi.mocked(deviceRepository.findAllDevices).mockResolvedValue(mockList);

      const result = await deviceController.getAll();
      expect(deviceRepository.findAllDevices).toHaveBeenCalledOnce();
      expect(result).toBe(mockList);
    });
  });

  describe('create', () => {
    it('creates device with auto-generated code when not provided', async () => {
      vi.mocked(deviceRepository.findAllDevices).mockResolvedValue([]);
      vi.mocked(deviceRepository.insertDevice).mockImplementation(async (payload: any) => payload);

      const result = await deviceController.create({
        name: 'Sony A7S3',
        category: 'CAMERA',
      });

      expect(deviceRepository.insertDevice).toHaveBeenCalledWith(
        expect.objectContaining({
          code: 'CAM-01',
          name: 'Sony A7S3',
          category: 'CAMERA',
        })
      );
      expect(result.code).toBe('CAM-01');
    });

    it('normalizes BORROWED condition to IN_USE', async () => {
      vi.mocked(deviceRepository.insertDevice).mockImplementation(async (payload: any) => payload);

      await deviceController.create({
        code: 'CAM-99',
        name: 'Sony A74',
        status: 'BORROWED',
      });

      expect(deviceRepository.insertDevice).toHaveBeenCalledWith(
        expect.objectContaining({
          status: 'IN_USE',
        })
      );
    });
  });

  describe('update and BUG-04', () => {
    it('updates device when all fields are provided', async () => {
      vi.mocked(deviceRepository.updateDeviceById).mockImplementation(async (_id: any, payload: any) => payload);

      await deviceController.update('d1', {
        name: 'New Name',
        category: 'AUDIO',
        status: 'AVAILABLE',
      });

      expect(deviceRepository.updateDeviceById).toHaveBeenCalledWith(
        'd1',
        expect.objectContaining({
          name: 'New Name',
          category: 'AUDIO',
          status: 'AVAILABLE',
        })
      );
    });

    it('BUG-04: partial update of device does not overwrite unrelated fields with null when undefined', async () => {
      vi.mocked(deviceRepository.updateDeviceById).mockImplementation(async (_id: any, payload: any) => payload);

      await deviceController.update('d1', {
        name: 'Renamed Device',
      });

      const calledPayload = vi.mocked(deviceRepository.updateDeviceById).mock.calls[0][1];
      expect(calledPayload).toEqual({ name: 'Renamed Device' });
      expect(calledPayload).not.toHaveProperty('category_id');
      expect(calledPayload).not.toHaveProperty('owner_id');
      expect('owner_id' in calledPayload).toBe(false);
      expect('category_id' in calledPayload).toBe(false);
    });

    it('allows explicitly passing null to clear owner_id or category_id', async () => {
      vi.mocked(deviceRepository.updateDeviceById).mockImplementation(async (_id: any, payload: any) => payload);

      await deviceController.update('d1', {
        name: 'Device without owner',
        ownerId: null,
        categoryId: null,
      });

      const calledPayload = vi.mocked(deviceRepository.updateDeviceById).mock.calls[0][1];
      expect(calledPayload.owner_id).toBeNull();
      expect(calledPayload.category_id).toBeNull();
    });
  });

  describe('delete', () => {
    it('deletes device by id', async () => {
      vi.mocked(deviceRepository.deleteDeviceById).mockResolvedValue(undefined);

      await deviceController.delete('d1');
      expect(deviceRepository.deleteDeviceById).toHaveBeenCalledWith('d1');
    });
  });

  describe('getAssignments', () => {
    it('fetches all device assignments', async () => {
      const mockAssignments = [{ id: 'da1' }] as any;
      vi.mocked(deviceRepository.findAllAssignments).mockResolvedValue(mockAssignments);

      const res = await deviceController.getAssignments();
      expect(res).toBe(mockAssignments);
    });
  });

  describe('assignDevice', () => {
    it('throws AppError 409 when device is already in active assignment for current/future job', async () => {
      vi.mocked(deviceRepository.findActiveBorrowedByDeviceId).mockResolvedValue({
        id: 'da1',
        operator: { name: 'Thanh Vien B' },
        job: { title: 'Job A' },
      } as any);

      await expect(
        deviceController.assignDevice({ deviceId: 'd1', operatorId: 'u2' })
      ).rejects.toThrow(/Một thiết bị chỉ có thể phân công cho 1 người/);
    });

    it('auto-closes expired past-date borrowed assignment and assigns device without conflict', async () => {
      vi.mocked(deviceRepository.findActiveBorrowedByDeviceId).mockResolvedValue({
        id: 'da_old',
        operator: { name: 'Thanh Vien Cu' },
        job: { title: 'Job Cu', date: '2020-01-01' },
      } as any);
      vi.mocked(deviceRepository.updateAssignmentById).mockResolvedValue({} as any);
      vi.mocked(deviceRepository.insertAssignment).mockResolvedValue({ id: 'da_new' } as any);
      vi.mocked(deviceRepository.updateDeviceById).mockResolvedValue({} as any);

      const res = await deviceController.assignDevice({
        deviceId: 'd1',
        operatorId: 'u2',
        jobId: 'j_new',
        borrowDate: '2026-11-22',
      });

      expect(deviceRepository.updateAssignmentById).toHaveBeenCalledWith(
        'da_old',
        expect.objectContaining({ status: 'RETURNED' })
      );
      expect(res.id).toBe('da_new');
    });

    it('creates assignment and updates device status to IN_USE', async () => {
      vi.mocked(deviceRepository.findActiveBorrowedByDeviceId).mockResolvedValue(null);
      vi.mocked(deviceRepository.insertAssignment).mockResolvedValue({ id: 'da2' } as any);
      vi.mocked(deviceRepository.updateDeviceById).mockResolvedValue({} as any);

      const res = await deviceController.assignDevice({
        deviceId: 'd1',
        operatorId: 'u1',
        jobId: 'j1',
        borrowDate: '2026-11-13',
      });

      expect(res.id).toBe('da2');
      expect(deviceRepository.updateDeviceById).toHaveBeenCalledWith('d1', { status: 'IN_USE' });
    });

    it('allows borrowing a device on a different day even if borrowed on another day', async () => {
      vi.mocked(deviceRepository.findActiveBorrowedByDeviceId).mockResolvedValue({
        id: 'da_day1',
        operator: { name: 'Thanh Vien A' },
        job: { title: 'Job Ngay 22', date: '2026-11-22' },
      } as any);
      vi.mocked(deviceRepository.insertAssignment).mockResolvedValue({ id: 'da_day2' } as any);
      vi.mocked(deviceRepository.updateDeviceById).mockResolvedValue({} as any);

      const res = await deviceController.assignDevice({
        deviceId: 'd1',
        operatorId: 'u2',
        jobId: 'j_day2',
        borrowDate: '2026-11-24',
      });

      expect(res.id).toBe('da_day2');
      expect(deviceRepository.insertAssignment).toHaveBeenCalledOnce();
    });

    it('throws AppError 400 when operator already holds another device on the same day', async () => {
      const futureDate = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
      vi.mocked(deviceRepository.findActiveBorrowedByDeviceId).mockResolvedValue(null);
      vi.mocked(deviceRepository.findActiveBorrowedByOperatorId).mockResolvedValue({
        id: 'da_op1',
        device_id: 'd_other',
        device: { name: 'Sony FX3' },
        job: { title: 'Job Live', date: futureDate },
      } as any);

      await expect(
        deviceController.assignDevice({
          deviceId: 'd1',
          operatorId: 'u1',
          borrowDate: futureDate,
        })
      ).rejects.toThrow(/Mỗi người chỉ được cầm 1 thiết bị/);
    });

    it('throws AppError 400 when operator already holds media device and tries to assign personal device', async () => {
      const futureDate = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
      vi.mocked(deviceRepository.findActiveBorrowedByDeviceId).mockResolvedValue(null);
      vi.mocked(deviceRepository.findActiveBorrowedByOperatorId).mockResolvedValue({
        id: 'da_media1',
        device_id: 'd_media',
        device: { name: 'Sony A7 IV' },
        job: { title: 'Job Event', date: futureDate },
        ownership_type: 'UTH_MEDIA',
      } as any);

      await expect(
        deviceController.assignDevice({
          deviceId: 'd_personal',
          operatorId: 'u1',
          borrowDate: futureDate,
          ownershipType: 'PERSONAL',
        })
      ).rejects.toThrow(/Nếu đã chọn máy Media thì không thể chọn thêm máy cá nhân/);
    });

    it('throws AppError 400 when operator already holds personal device and tries to assign media device', async () => {
      const futureDate = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
      vi.mocked(deviceRepository.findActiveBorrowedByDeviceId).mockResolvedValue(null);
      vi.mocked(deviceRepository.findActiveBorrowedByOperatorId).mockResolvedValue({
        id: 'da_personal1',
        device_id: 'd_personal',
        device: { name: 'Sony A7C Personal' },
        job: { title: 'Job Event', date: futureDate },
        ownership_type: 'PERSONAL',
      } as any);

      await expect(
        deviceController.assignDevice({
          deviceId: 'd_media',
          operatorId: 'u1',
          borrowDate: futureDate,
          ownershipType: 'UTH_MEDIA',
        })
      ).rejects.toThrow(/Không thể chọn thêm máy Media UTH/);
    });

    it('auto-closes expired past-date operator assignment and frees old device to AVAILABLE', async () => {
      vi.mocked(deviceRepository.findActiveBorrowedByDeviceId).mockResolvedValue(null);
      vi.mocked(deviceRepository.findActiveBorrowedByOperatorId).mockResolvedValue({
        id: 'da_old_op',
        device_id: 'd_old',
        device: { name: 'Sony FX3' },
        job: { title: 'Old Job', date: '2025-01-10' },
      } as any);
      vi.mocked(deviceRepository.updateAssignmentById).mockResolvedValue({} as any);
      vi.mocked(deviceRepository.insertAssignment).mockResolvedValue({ id: 'da_new_op' } as any);
      vi.mocked(deviceRepository.updateDeviceById).mockResolvedValue({} as any);

      const res = await deviceController.assignDevice({
        deviceId: 'd_new',
        operatorId: 'u1',
        jobId: 'j_new',
      });

      expect(res.id).toBe('da_new_op');
      expect(deviceRepository.updateDeviceById).toHaveBeenCalledWith('d_old', { status: 'AVAILABLE' });
      expect(deviceRepository.updateDeviceById).toHaveBeenCalledWith('d_new', { status: 'IN_USE' });
    });
  });

  describe('returnDevice', () => {
    it('updates assignment to RETURNED and sets device status to AVAILABLE', async () => {
      vi.mocked(deviceRepository.updateAssignmentById).mockResolvedValue({
        id: 'da1',
        deviceId: 'd1',
        status: 'RETURNED',
      } as any);
      vi.mocked(deviceRepository.updateDeviceById).mockResolvedValue({} as any);

      const res = await deviceController.returnDevice('da1', {
        returnNote: 'Tra day du',
      });
      expect(res.status).toBe('RETURNED');
      expect(deviceRepository.updateDeviceById).toHaveBeenCalledWith('d1', { status: 'AVAILABLE' });
    });

    it('does not create duplicate maintenance log when updating proof on an already-ISSUE assignment', async () => {
      vi.mocked(deviceRepository.findAssignmentById).mockResolvedValue({
        id: 'da_issue',
        deviceId: 'd1',
        operatorId: 'u1',
        jobId: 'j1',
        status: 'ISSUE',
      } as any);
      vi.mocked(deviceRepository.updateAssignmentById).mockResolvedValue({
        id: 'da_issue',
        deviceId: 'd1',
        operatorId: 'u1',
        status: 'ISSUE',
      } as any);
      vi.mocked(deviceRepository.updateDeviceById).mockResolvedValue({} as any);

      await deviceController.returnDevice('da_issue', {
        deviceCondition: 'MAINTENANCE',
        checkOutProofUrl: 'https://example.com/new-proof.jpg',
        bypassLock: true,
      });

      expect(deviceRepository.insertMaintenanceLog).not.toHaveBeenCalled();
    });
  });

  describe('getMaintenanceLogs', () => {
    it('calls findMaintenanceLogs with optional deviceId', async () => {
      vi.mocked(deviceRepository.findMaintenanceLogs).mockResolvedValue([]);
      await deviceController.getMaintenanceLogs('d1');
      expect(deviceRepository.findMaintenanceLogs).toHaveBeenCalledWith('d1');
    });
  });

  describe('reportMaintenance and BUG-06', () => {
    it('creates maintenance log and updates device status to MAINTENANCE', async () => {
      const mockLog = { id: 'm1', deviceId: 'd1' } as any;
      vi.mocked(deviceRepository.insertMaintenanceLog).mockResolvedValue(mockLog);
      vi.mocked(deviceRepository.updateDeviceById).mockResolvedValue({} as any);

      const res = await deviceController.reportMaintenance({
        deviceId: 'd1',
        issueDescription: 'Kẹt cò zoom',
      });

      expect(res).toBe(mockLog);
      expect(deviceRepository.updateDeviceById).toHaveBeenCalledWith('d1', { status: 'MAINTENANCE' });
    });

    it('BUG-06: propagates error if updating device status to MAINTENANCE fails', async () => {
      vi.mocked(deviceRepository.insertMaintenanceLog).mockResolvedValue({ id: 'm1' } as any);
      vi.mocked(deviceRepository.updateDeviceById).mockRejectedValue(
        new Error('Database error on device update')
      );

      await expect(
        deviceController.reportMaintenance({
          deviceId: 'd1',
          issueDescription: 'Rơi vỡ ống kính',
        })
      ).rejects.toThrow('Database error on device update');
    });
  });

  describe('updateMaintenanceLog and BUG-05', () => {
    it('updates device to AVAILABLE when status is FIXED', async () => {
      vi.mocked(deviceRepository.updateMaintenanceLogById).mockResolvedValue({
        id: 'm1',
        deviceId: 'd1',
        status: 'FIXED',
      } as any);
      vi.mocked(deviceRepository.updateDeviceById).mockResolvedValue({} as any);

      const res = await deviceController.updateMaintenanceLog('m1', {
        status: 'FIXED',
      });

      expect(res.status).toBe('FIXED');
      expect(deviceRepository.updateDeviceById).toHaveBeenCalledWith('d1', { status: 'AVAILABLE' });
    });

    it('updates device to RETIRED when status is CANT_FIX', async () => {
      vi.mocked(deviceRepository.updateMaintenanceLogById).mockResolvedValue({
        id: 'm1',
        deviceId: 'd1',
        status: 'CANT_FIX',
      } as any);
      vi.mocked(deviceRepository.updateDeviceById).mockResolvedValue({} as any);

      await deviceController.updateMaintenanceLog('m1', {
        status: 'CANT_FIX',
      });

      expect(deviceRepository.updateDeviceById).toHaveBeenCalledWith('d1', { status: 'RETIRED' });
    });

    it('BUG-05: updateMaintenanceLog uses updated.deviceId and rejects when payload.deviceId does not match', async () => {
      vi.mocked(deviceRepository.updateMaintenanceLogById).mockResolvedValue({
        id: 'm1',
        deviceId: 'd_actual',
        status: 'FIXED',
      } as any);

      await expect(
        deviceController.updateMaintenanceLog('m1', {
          deviceId: 'd_wrong',
          status: 'FIXED',
        })
      ).rejects.toThrow(/Mã thiết bị không khớp với biên bản bảo trì/);

      expect(deviceRepository.updateDeviceById).not.toHaveBeenCalledWith('d_wrong', expect.anything());
    });
  });

  describe('deleteMaintenanceLog', () => {
    it('deletes maintenance log by id', async () => {
      vi.mocked(deviceRepository.deleteMaintenanceLogById).mockResolvedValue(undefined);
      await deviceController.deleteMaintenanceLog('m1');
      expect(deviceRepository.deleteMaintenanceLogById).toHaveBeenCalledWith('m1');
    });
  });

  describe('returnDevice', () => {
    it('blocks returnDevice when jobDate is in the future', async () => {
      const tomorrowStr = dayjs().add(1, 'day').format('YYYY-MM-DD');

      await expect(
        deviceController.returnDevice('da-1', {
          jobDate: tomorrowStr,
          checkOutProofUrl: 'https://drive.google.com/proof',
        })
      ).rejects.toThrow('Chưa đến ngày diễn ra sự kiện');

      expect(deviceRepository.updateAssignmentById).not.toHaveBeenCalled();
    });

    it('allows returnDevice when jobDate is today', async () => {
      const todayStr = dayjs().format('YYYY-MM-DD');
      vi.mocked(deviceRepository.updateAssignmentById).mockResolvedValue({
        id: 'da-1',
        deviceId: 'dev-1',
        status: 'RETURNED',
      } as any);
      vi.mocked(deviceRepository.updateDeviceById).mockResolvedValue({} as any);

      await expect(
        deviceController.returnDevice('da-1', {
          jobDate: todayStr,
          checkOutProofUrl: 'https://drive.google.com/proof',
        })
      ).resolves.not.toThrow();

      expect(deviceRepository.updateAssignmentById).toHaveBeenCalled();
    });
  });

  describe('clearDeviceAssignmentProof', () => {
    it('clears check-in proof and resets check_in fields to null', async () => {
      vi.mocked(deviceRepository.updateAssignmentById).mockResolvedValue({ id: 'da-1' } as any);

      await deviceController.clearDeviceAssignmentProof('da-1', 'CHECKIN');

      expect(deviceRepository.updateAssignmentById).toHaveBeenCalledWith('da-1', {
        check_in_at: null,
        check_in_location: null,
        check_in_proof_url: null,
      });
    });

    it('clears check-out proof, reverts status to BORROWED and restores device to IN_USE', async () => {
      vi.mocked(deviceRepository.updateAssignmentById).mockResolvedValue({
        id: 'da-1',
        deviceId: 'dev-1',
        status: 'BORROWED',
      } as any);
      vi.mocked(deviceRepository.updateDeviceById).mockResolvedValue({} as any);

      await deviceController.clearDeviceAssignmentProof('da-1', 'CHECKOUT');

      expect(deviceRepository.updateAssignmentById).toHaveBeenCalledWith('da-1', {
        status: 'BORROWED',
        return_date: null,
        return_note: null,
        check_out_at: null,
        check_out_location: null,
        check_out_proof_url: null,
      });
      expect(deviceRepository.updateDeviceById).toHaveBeenCalledWith('dev-1', { status: 'IN_USE' });
    });

    it('throws error when assignmentId is missing', async () => {
      await expect(deviceController.clearDeviceAssignmentProof('', 'CHECKIN')).rejects.toThrow(
        'Thiếu mã phân công thiết bị!'
      );
    });

    it('throws error when type is invalid', async () => {
      await expect(
        deviceController.clearDeviceAssignmentProof('da-1', 'OTHER' as any)
      ).rejects.toThrow('Loại minh chứng không hợp lệ!');
    });
  });

  describe('unassignDevice', () => {
    it('frees media device back to AVAILABLE and deletes assignment', async () => {
      vi.mocked(deviceRepository.findAssignmentById).mockResolvedValue({
        id: 'da-1',
        deviceId: 'dev-1',
      } as any);
      vi.mocked(deviceRepository.updateDeviceById).mockResolvedValue({} as any);
      vi.mocked(deviceRepository.deleteAssignmentById).mockResolvedValue(undefined);

      await deviceController.unassignDevice('da-1');

      expect(deviceRepository.findAssignmentById).toHaveBeenCalledWith('da-1');
      expect(deviceRepository.deleteAssignmentById).toHaveBeenCalledWith('da-1');
      expect(deviceRepository.updateDeviceById).toHaveBeenCalledWith('dev-1', { status: 'AVAILABLE' });
      const deleteOrder = vi.mocked(deviceRepository.deleteAssignmentById).mock.invocationCallOrder[0];
      const updateOrder = vi.mocked(deviceRepository.updateDeviceById).mock.invocationCallOrder[0];
      expect(deleteOrder).toBeLessThan(updateOrder);
    });

    it('MED-02: does not set device AVAILABLE if deleteAssignmentById fails', async () => {
      vi.mocked(deviceRepository.findAssignmentById).mockResolvedValue({
        id: 'da-1',
        deviceId: 'dev-1',
      } as any);
      vi.mocked(deviceRepository.deleteAssignmentById).mockRejectedValue(new Error('RLS forbidden'));

      await expect(deviceController.unassignDevice('da-1')).rejects.toThrow('RLS forbidden');
      expect(deviceRepository.updateDeviceById).not.toHaveBeenCalled();
    });

    it('MED-02: returnDevice with ISSUE relies on DB trigger and does not insert duplicate client maintenance log', async () => {
      vi.mocked(deviceRepository.findAssignmentById).mockResolvedValue({
        id: 'da-1',
        deviceId: 'dev-1',
        operatorId: 'u1',
        status: 'BORROWED',
      } as any);
      vi.mocked(deviceRepository.updateAssignmentById).mockResolvedValue({
        id: 'da-1',
        deviceId: 'dev-1',
        operatorId: 'u1',
        status: 'ISSUE',
      } as any);
      vi.mocked(deviceRepository.updateDeviceById).mockResolvedValue({} as any);

      await deviceController.returnDevice('da-1', {
        deviceCondition: 'MAINTENANCE',
        returnNote: 'Lỗi màn hình',
        checkOutProofUrl: 'https://drive.google.com/file/d/abc123/view',
      });

      expect(deviceRepository.insertMaintenanceLog).not.toHaveBeenCalled();
      expect(deviceRepository.updateDeviceById).toHaveBeenCalledWith('dev-1', { status: 'MAINTENANCE' });
    });

    it('CRIT-02: blocks unsafe proof URLs on checkInDevice and returnDevice', async () => {
      await expect(
        deviceController.checkInDevice('da-1', {
          proofUrl: 'data:image/svg+xml;base64,PHN2Zz4=',
        })
      ).rejects.toThrow(/không hợp lệ hoặc không an toàn/);

      await expect(
        deviceController.returnDevice('da-1', {
          checkOutProofUrl: 'javascript:alert(1)',
        })
      ).rejects.toThrow(/không hợp lệ hoặc không an toàn/);
    });

    it('deletes assignment even if deviceId is not present (personal device)', async () => {
      vi.mocked(deviceRepository.findAssignmentById).mockResolvedValue({
        id: 'da-2',
        deviceId: undefined,
      } as any);
      vi.mocked(deviceRepository.deleteAssignmentById).mockResolvedValue(undefined);

      await deviceController.unassignDevice('da-2');

      expect(deviceRepository.updateDeviceById).not.toHaveBeenCalled();
      expect(deviceRepository.deleteAssignmentById).toHaveBeenCalledWith('da-2');
    });

    it('throws error when assignmentId is missing', async () => {
      await expect(deviceController.unassignDevice('')).rejects.toThrow(
        'Thiếu mã phân công thiết bị!'
      );
    });
  });
});
