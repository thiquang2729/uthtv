import { beforeEach, describe, expect, it, vi } from 'vitest';
import { deviceController, generateAutoDeviceCode } from './deviceController';
import { deviceRepository } from '../models/repositories/deviceRepository';
import type { DeviceMaintenanceLog } from '../models/entities';

vi.mock('../models/repositories/deviceRepository', () => ({ deviceRepository: {
  updateDeviceById: vi.fn(), findActiveBorrowedByDeviceId: vi.fn(), insertAssignment: vi.fn(),
  insertMaintenanceLog: vi.fn(), updateMaintenanceLogById: vi.fn(),
} }));

beforeEach(() => vi.resetAllMocks());

describe('automatic device codes', () => {
  it('starts at 01 for an empty directory', () => {
    expect(generateAutoDeviceCode()).toBe('CAM-01');
  });
  it('ignores unrelated/malformed codes and handles case and whitespace', () => {
    expect(generateAutoDeviceCode('CAMERA', [
      { code: ' cam-09 ' }, { code: 'CAM-02' }, { code: 'LEN-99' }, { code: 'CAM-oops' }, {},
    ])).toBe('CAM-10');
  });
  it('does not truncate codes after 99', () => {
    expect(generateAutoDeviceCode('LENS', [{ code: 'LEN-99' }])).toBe('LEN-100');
  });
  it.each(['AUDIO', 'MIC'])('shares the MIC prefix for %s', (category) => {
    expect(generateAutoDeviceCode(category, [{ code: 'MIC-01' }])).toBe('MIC-02');
  });
});

describe('device workflows', () => {
  it('rejects assigning a device that already has an active borrower', async () => {
    vi.mocked(deviceRepository.findActiveBorrowedByDeviceId).mockResolvedValue({
      id: 'a1', operator: { name: 'Borrower' }, job: { title: 'Existing job' },
    } as any);
    await expect(deviceController.assignDevice({ deviceId: 'd1' }))
      .rejects.toMatchObject({ code: 'DEVICE_ALREADY_ASSIGNED' });
    expect(deviceRepository.insertAssignment).not.toHaveBeenCalled();
  });

  it('does not insert when the active borrower lookup fails', async () => {
    vi.mocked(deviceRepository.findActiveBorrowedByDeviceId).mockRejectedValue(new Error('lookup failed'));
    await expect(deviceController.assignDevice({ deviceId: 'd1' })).rejects.toThrow('lookup failed');
    expect(deviceRepository.insertAssignment).not.toHaveBeenCalled();
  });

  it.fails('BUG-04: a name-only update must not erase owner/category links', async () => {
    await deviceController.update('d1', { name: 'New name' });
    const payload = vi.mocked(deviceRepository.updateDeviceById).mock.calls[0][1];
    expect(payload).not.toHaveProperty('owner_id');
    expect(payload).not.toHaveProperty('category_id');
  });

  it.fails('BUG-05: maintenance completion must update the device belonging to the saved log', async () => {
    vi.mocked(deviceRepository.updateMaintenanceLogById).mockResolvedValue({
      id: 'm1', deviceId: 'actual-device', status: 'FIXED',
    } as DeviceMaintenanceLog);
    await deviceController.updateMaintenanceLog('m1', { status: 'FIXED', deviceId: 'wrong-device' });
    expect(deviceRepository.updateDeviceById).toHaveBeenCalledWith('actual-device', { status: 'AVAILABLE' });
  });

  it.fails('BUG-06: reporting maintenance must not silently succeed if the device status update fails', async () => {
    vi.mocked(deviceRepository.insertMaintenanceLog).mockResolvedValue({ id: 'm1', deviceId: 'd1' } as DeviceMaintenanceLog);
    vi.mocked(deviceRepository.updateDeviceById).mockRejectedValue(new Error('status update failed'));
    await expect(deviceController.reportMaintenance({ deviceId: 'd1', issueDescription: 'Broken lens' }))
      .rejects.toThrow('status update failed');
  });
});
