import { AppError, normalizeErrorMessage } from '../core/errors';
import { deviceRepository } from '../models/repositories/deviceRepository';
import type { Device, DeviceAssignment, DeviceMaintenanceLog } from '../models/entities';
import { validateDeviceCheckOutDate } from '../utils/checkInValidation';
import { isUserLockedInJob, isOperatorDoneInJob, throwAssignmentCompletedLock } from '../core/assignmentLock';
import { isValidProofUrl } from '../utils/proofStorage';

/** Chặn thao tác thiết bị nếu nhân sự đã ấn "Hoàn thành Job" ở Job đó. */
const ensureOperatorNotLockedInJob = async (
  jobId?: string | null,
  operatorId?: string | null
): Promise<void> => {
  if (!jobId || !operatorId) return;
  const assignments = (await deviceRepository.findJobAssignmentsForOperator(jobId, operatorId)) || [];
  if (isUserLockedInJob(assignments, operatorId) || isOperatorDoneInJob(assignments, operatorId)) {
    throwAssignmentCompletedLock();
  }
};

const loadEditableDeviceAssignment = async (
  assignmentId: string
): Promise<DeviceAssignment | null> => {
  const target = await deviceRepository.findAssignmentById(assignmentId);
  if (target) {
    await ensureOperatorNotLockedInJob(target.jobId, target.operatorId);
  }
  return target || null;
};

const CATEGORY_PREFIX_MAP: Record<string, string> = {
  CAMERA: 'CAM',
  LENS: 'LEN',
  AUDIO: 'MIC',
  MIC: 'MIC',
  LIGHTING: 'LED',
  LIGHT: 'LED',
  GIMBAL: 'GIM',
  DRONE: 'DRN',
  FLYCAM: 'DRN',
  TRIPOD: 'TRI',
  STORAGE: 'MEM',
  MEMORY_CARD: 'MEM',
  ACCESSORY: 'ACC',
  OTHER_TECH: 'TEC',
};

const formatLocalDate = (d: Date = new Date()): string => {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export const generateAutoDeviceCode = (
  categoryCode: string = 'CAMERA',
  existingDevices: Array<{ code?: string }> = []
): string => {
  const prefix =
    CATEGORY_PREFIX_MAP[categoryCode] ||
    (categoryCode ? categoryCode.slice(0, 3).toUpperCase() : 'TB');
  const regex = new RegExp(`^${prefix}-(\\d+)$`, 'i');
  let maxNum = 0;
  existingDevices.forEach((d) => {
    const match = regex.exec(String(d.code || '').trim());
    if (match) {
      const n = parseInt(match[1], 10);
      if (!isNaN(n) && n > maxNum) maxNum = n;
    }
  });
  const existingCodes = new Set(
    existingDevices.map((d) => String(d.code || '').trim().toUpperCase())
  );
  let counter = maxNum + 1;
  let candidate = `${prefix}-${String(counter).padStart(2, '0')}`;
  while (existingCodes.has(candidate.toUpperCase())) {
    counter += 1;
    candidate = `${prefix}-${String(counter).padStart(2, '0')}`;
  }
  return candidate;
};

export const deviceController = {
  getAll: async (): Promise<Device[]> => {
    return deviceRepository.findAllDevices();
  },

  create: async (deviceData: any): Promise<Device> => {
    const statusValue =
      deviceData.status === 'BORROWED'
        ? 'IN_USE'
        : deviceData.status || deviceData.condition || 'AVAILABLE';

    const categoryValue = deviceData.category || deviceData.type || 'CAMERA';
    let finalCode = String(deviceData.code || '').trim();
    if (!finalCode) {
      const allDevices = await deviceRepository.findAllDevices().catch(() => []);
      finalCode = generateAutoDeviceCode(categoryValue, allDevices);
    }

    return deviceRepository.insertDevice({
      code: finalCode,
      name: String(deviceData.name || '').trim(),
      category: categoryValue,
      category_id: deviceData.categoryId || null,
      ownership: deviceData.ownership || 'UTH_MEDIA',
      owner_id: deviceData.ownerId || null,
      owner_name: deviceData.ownerName || null,
      status: statusValue,
      specs: deviceData.specs || null,
      notes: deviceData.notes || null,
    });
  },

  update: async (id: string, deviceData: any): Promise<Device> => {
    const payload: Record<string, any> = {};

    if (deviceData.name !== undefined) payload.name = deviceData.name;
    if (deviceData.category !== undefined || deviceData.type !== undefined) {
      payload.category = deviceData.category ?? deviceData.type;
    }
    if (deviceData.categoryId !== undefined) payload.category_id = deviceData.categoryId;
    if (deviceData.category_id !== undefined) payload.category_id = deviceData.category_id;
    if (deviceData.ownership !== undefined) payload.ownership = deviceData.ownership;
    if (deviceData.ownerId !== undefined) payload.owner_id = deviceData.ownerId;
    if (deviceData.owner_id !== undefined) payload.owner_id = deviceData.owner_id;
    if (deviceData.ownerName !== undefined) payload.owner_name = deviceData.ownerName;
    if (deviceData.owner_name !== undefined) payload.owner_name = deviceData.owner_name;
    if (deviceData.status !== undefined || deviceData.condition !== undefined) {
      const rawStatus = deviceData.status ?? deviceData.condition;
      payload.status = rawStatus === 'BORROWED' ? 'IN_USE' : rawStatus;
    }
    if (deviceData.specs !== undefined) payload.specs = deviceData.specs;
    if (deviceData.notes !== undefined) payload.notes = deviceData.notes;

    return deviceRepository.updateDeviceById(id, payload);
  },

  delete: async (id: string): Promise<void> => {
    return deviceRepository.deleteDeviceById(id);
  },

  getAssignments: async (): Promise<DeviceAssignment[]> => {
    return deviceRepository.findAllAssignments();
  },

  assignDevice: async (assignmentData: any): Promise<any> => {
    await ensureOperatorNotLockedInJob(assignmentData.jobId, assignmentData.operatorId);

    const targetBorrowDate = assignmentData.borrowDate
      ? String(assignmentData.borrowDate).slice(0, 10)
      : undefined;
    const existingActive = await deviceRepository.findActiveBorrowedByDeviceId(
      assignmentData.deviceId,
      targetBorrowDate
    );

    if (existingActive) {
      const todayStr = formatLocalDate();
      const existingJobDate = (existingActive.job as any)?.date
        ? String((existingActive.job as any).date).slice(0, 10)
        : (existingActive as any).borrow_date
        ? String((existingActive as any).borrow_date).slice(0, 10)
        : null;

      // Nếu thiết bị đang kẹt ở một Job cũ đã qua ngày, tự động đóng phiếu mượn cũ để tránh xung đột
      if (existingJobDate && existingJobDate < todayStr) {
        const closedByRpc =
          typeof deviceRepository.closeExpiredAssignmentRpc === 'function'
            ? await deviceRepository.closeExpiredAssignmentRpc(existingActive.id).catch(() => false)
            : false;
        if (!closedByRpc) {
          await deviceRepository
            .updateAssignmentById(existingActive.id, {
              status: 'RETURNED',
              return_date: new Date().toISOString(),
              return_note: 'Hệ thống tự động đóng phiếu mượn do Job đã qua ngày',
            })
            .catch(() => {});
          await deviceRepository
            .updateDeviceById(assignmentData.deviceId, { status: 'AVAILABLE' })
            .catch(() => {});
        }
      } else if (!existingJobDate || !targetBorrowDate || existingJobDate === targetBorrowDate) {
        const holderName = (existingActive.operator as any)?.name || 'thành viên khác';
        const jobTitle = (existingActive.job as any)?.title || 'Job khác';
        throw new AppError(
          `Thiết bị này đã được bàn giao cho ${holderName} (${jobTitle}) trong ngày này. Một thiết bị chỉ có thể phân công cho 1 người phụ trách tại một thời điểm!`,
          'DEVICE_ALREADY_ASSIGNED',
          409
        );
      }
    }

    // Kiểm tra nguyên tắc: 1 người chỉ được cầm 1 thiết bị tại một thời điểm
    const existingOperatorActive = await deviceRepository.findActiveBorrowedByOperatorId(
      assignmentData.operatorId,
      targetBorrowDate
    );

    if (existingOperatorActive && existingOperatorActive.device_id !== assignmentData.deviceId) {
      const todayStr = formatLocalDate();
      const existingOpJobDate = (existingOperatorActive.job as any)?.date
        ? String((existingOperatorActive.job as any).date).slice(0, 10)
        : (existingOperatorActive as any).borrow_date
        ? String((existingOperatorActive as any).borrow_date).slice(0, 10)
        : null;

      if (existingOpJobDate && existingOpJobDate < todayStr) {
        const closedOpByRpc =
          typeof deviceRepository.closeExpiredAssignmentRpc === 'function'
            ? await deviceRepository.closeExpiredAssignmentRpc(existingOperatorActive.id).catch(() => false)
            : false;
        if (!closedOpByRpc) {
          await deviceRepository
            .updateAssignmentById(existingOperatorActive.id, {
              status: 'RETURNED',
              return_date: new Date().toISOString(),
              return_note: 'Hệ thống tự động đóng phiếu mượn cũ do Job đã qua ngày',
            })
            .catch(() => {});
          if (existingOperatorActive.device_id) {
            await deviceRepository
              .updateDeviceById(existingOperatorActive.device_id, { status: 'AVAILABLE' })
              .catch(() => {});
          }
        }
      } else if (!existingOpJobDate || !targetBorrowDate || existingOpJobDate === targetBorrowDate) {
        const curDevName = (existingOperatorActive.device as any)?.name || 'thiết bị khác';
        const curDevOwnership = (existingOperatorActive as any).ownership_type;
        const isCurMedia = curDevOwnership !== 'PERSONAL';
        const isNewPersonal = assignmentData.ownershipType === 'PERSONAL';

        if (isCurMedia && isNewPersonal) {
          throw new AppError(
            `Nhân sự này đã nhận máy Media UTH ("${curDevName}"). Nếu đã chọn máy Media thì không thể chọn thêm máy cá nhân! Mỗi người chỉ được cầm 1 thiết bị.`,
            'OPERATOR_ALREADY_HAS_MEDIA_DEVICE',
            400
          );
        } else if (!isCurMedia && !isNewPersonal) {
          throw new AppError(
            `Nhân sự này đã đăng ký máy cá nhân ("${curDevName}"). Không thể chọn thêm máy Media UTH! Mỗi người chỉ được cầm 1 thiết bị.`,
            'OPERATOR_ALREADY_HAS_PERSONAL_DEVICE',
            400
          );
        }

        throw new AppError(
          `Nhân sự này hiện đang giữ thiết bị "${curDevName}". Mỗi người chỉ được cầm 1 thiết bị!`,
          'OPERATOR_ALREADY_HAS_DEVICE',
          400
        );
      }
    }

    try {
      const created = await deviceRepository.insertAssignment({
        device_id: assignmentData.deviceId,
        operator_id: assignmentData.operatorId,
        job_id: assignmentData.jobId,
        borrow_date: assignmentData.borrowDate || new Date().toISOString(),
        shift_time: assignmentData.shiftTime || null,
        handover_note: assignmentData.handoverNote || null,
        status: 'BORROWED',
        ownership_type: assignmentData.ownershipType || 'UTH_MEDIA',
      });

      await deviceRepository.updateDeviceById(assignmentData.deviceId, { status: 'IN_USE' }).catch(() => {});

      return created;
    } catch (error) {
      throw new AppError(normalizeErrorMessage(error, 'Không thể bàn giao thiết bị!'));
    }
  },

  unassignDevice: async (assignmentId: string): Promise<void> => {
    if (!assignmentId) {
      throw new AppError('Thiếu mã phân công thiết bị!', 'MISSING_ASSIGNMENT_ID', 400);
    }
    const target = await loadEditableDeviceAssignment(assignmentId);
    // Xóa phân công TRƯỚC để tránh đổi trạng thái thiết bị sai nếu bị RLS từ chối
    await deviceRepository.deleteAssignmentById(assignmentId);
    if (target?.deviceId) {
      const stillBorrowed =
        typeof deviceRepository.findActiveBorrowedByDeviceId === 'function'
          ? await deviceRepository.findActiveBorrowedByDeviceId(target.deviceId).catch(() => null)
          : null;
      if (!stillBorrowed) {
        await deviceRepository.updateDeviceById(target.deviceId, { status: 'AVAILABLE' }).catch(() => {});
      }
    }
  },

  checkInDevice: async (
    assignmentId: string,
    data: { proofUrl: string; location?: string; checkInAt?: string }
  ): Promise<DeviceAssignment> => {
    const cleanUrl = (data.proofUrl || '').trim();
    if (!cleanUrl) {
      throw new AppError(
        'Vui lòng nhập link ảnh / thư mục Timemark Check-in nhận thiết bị trên Google Drive!',
        'MISSING_PROOF_URL',
        400
      );
    }
    if (!isValidProofUrl(cleanUrl)) {
      throw new AppError(
        'Đường dẫn hoặc ảnh minh chứng Check-in nhận thiết bị không hợp lệ hoặc không an toàn!',
        'INVALID_PROOF_URL',
        400
      );
    }
    await loadEditableDeviceAssignment(assignmentId);
    return deviceRepository.updateAssignmentById(assignmentId, {
      check_in_at: data.checkInAt || new Date().toISOString(),
      check_in_location: data.location?.trim() || null,
      check_in_proof_url: cleanUrl,
    });
  },

  clearDeviceAssignmentProof: async (
    assignmentId: string,
    type: 'CHECKIN' | 'CHECKOUT'
  ): Promise<DeviceAssignment> => {
    if (!assignmentId) {
      throw new AppError('Thiếu mã phân công thiết bị!', 'MISSING_ASSIGNMENT_ID', 400);
    }
    await loadEditableDeviceAssignment(assignmentId);
    if (type === 'CHECKIN') {
      return deviceRepository.updateAssignmentById(assignmentId, {
        check_in_at: null,
        check_in_location: null,
        check_in_proof_url: null,
      });
    }
    if (type === 'CHECKOUT') {
      const updated = await deviceRepository.updateAssignmentById(assignmentId, {
        status: 'BORROWED',
        return_date: null,
        return_note: null,
        check_out_at: null,
        check_out_location: null,
        check_out_proof_url: null,
      });
      if (updated.deviceId) {
        await deviceRepository.updateDeviceById(updated.deviceId, { status: 'IN_USE' }).catch(() => {});
      }
      return updated;
    }
    throw new AppError('Loại minh chứng không hợp lệ!', 'INVALID_PROOF_TYPE', 400);
  },

  returnDevice: async (
    assignmentId: string,
    returnData: {
      jobDate?: string;
      returnNote?: string;
      deviceCondition?: string;
      checkOutProofUrl?: string;
      checkOutLocation?: string;
      checkInProofUrl?: string;
      checkInLocation?: string;
      bypassLock?: boolean;
    }
  ): Promise<DeviceAssignment> => {
    if (returnData.jobDate) {
      const dateCheck = validateDeviceCheckOutDate(returnData.jobDate);
      if (!dateCheck.arrived) {
        throw new AppError(
          dateCheck.errorMessage || 'Chưa đến ngày diễn ra sự kiện để trả máy!',
          'PREMATURE_DEVICE_CHECKOUT',
          400
        );
      }
    }

    // Đã ấn Hoàn thành Job: không được đổi ảnh trả máy nữa (trừ khi bypassLock của Admin/Thống Trị).
    // Ngoại lệ duy nhất: máy CHƯA được trả (trường hợp Thống Trị duyệt đặc cách) vẫn được hoàn trả lần đầu để không kẹt thiết bị.
    const currentDa = await deviceRepository.findAssignmentById(assignmentId);
    if (!returnData.bypassLock && currentDa && (currentDa.status === 'RETURNED' || currentDa.status === 'ISSUE')) {
      await ensureOperatorNotLockedInJob(currentDa.jobId, currentDa.operatorId);
    }

    const isIssue = returnData.deviceCondition === 'MAINTENANCE';
    const assignmentStatus: 'RETURNED' | 'ISSUE' = isIssue ? 'ISSUE' : 'RETURNED';
    const nowIso = new Date().toISOString();

    const updatePayload: Record<string, any> = {
      status: assignmentStatus,
      return_date: nowIso,
      return_note: returnData.returnNote || null,
    };

    if (returnData.checkOutProofUrl?.trim()) {
      const cleanOut = returnData.checkOutProofUrl.trim();
      if (!isValidProofUrl(cleanOut)) {
        throw new AppError(
          'Đường dẫn hoặc ảnh minh chứng Check-out trả thiết bị không hợp lệ hoặc không an toàn!',
          'INVALID_PROOF_URL',
          400
        );
      }
      updatePayload.check_out_at = nowIso;
      updatePayload.check_out_proof_url = cleanOut;
      updatePayload.check_out_location = returnData.checkOutLocation?.trim() || null;
    }

    if (returnData.checkInProofUrl?.trim()) {
      const cleanIn = returnData.checkInProofUrl.trim();
      if (!isValidProofUrl(cleanIn)) {
        throw new AppError(
          'Đường dẫn hoặc ảnh minh chứng Check-in nhận thiết bị không hợp lệ hoặc không an toàn!',
          'INVALID_PROOF_URL',
          400
        );
      }
      updatePayload.check_in_at = currentDa?.checkInAt || nowIso;
      updatePayload.check_in_proof_url = cleanIn;
      updatePayload.check_in_location = returnData.checkInLocation?.trim() || null;
    }

    const updated = await deviceRepository.updateAssignmentById(assignmentId, updatePayload);

    if (updated.deviceId) {
      const nextDeviceStatus = isIssue ? 'MAINTENANCE' : 'AVAILABLE';
      await deviceRepository.updateDeviceById(updated.deviceId, { status: nextDeviceStatus }).catch(() => {});
      // Lưu ý: khi status chuyển sang ISSUE, trigger sync_device_status() ở tầng DB đã tự tạo phiếu bảo trì
      // (không chèn thêm phía client để tránh sinh 2 phiếu bảo trì trùng lặp).
    }

    return updated;
  },

  getMaintenanceLogs: async (deviceId?: string): Promise<DeviceMaintenanceLog[]> => {
    return deviceRepository.findMaintenanceLogs(deviceId);
  },

  reportMaintenance: async (payload: {
    deviceId: string;
    reportedBy?: string;
    responsibleUserId?: string;
    issueDescription: string;
    repairCost?: number;
    repairVendor?: string;
    sentDate?: string;
    notes?: string;
  }): Promise<DeviceMaintenanceLog> => {
    const created = await deviceRepository.insertMaintenanceLog({
      device_id: payload.deviceId,
      reported_by: payload.reportedBy || null,
      responsible_user_id: payload.responsibleUserId || null,
      issue_description: payload.issueDescription,
      repair_cost: payload.repairCost || 0,
      repair_vendor: payload.repairVendor || null,
      sent_date: payload.sentDate || formatLocalDate(),
      notes: payload.notes || null,
    });

    await deviceRepository.updateDeviceById(payload.deviceId, { status: 'MAINTENANCE' });
    return created;
  },

  updateMaintenanceLog: async (
    id: string,
    payload: {
      deviceId?: string;
      status?: 'IN_PROGRESS' | 'FIXED' | 'CANT_FIX';
      repairCost?: number;
      repairVendor?: string;
      returnedDate?: string;
      notes?: string;
    }
  ): Promise<DeviceMaintenanceLog> => {
    const updatePayload: Record<string, any> = {};
    if (payload.status !== undefined) updatePayload.status = payload.status;
    if (payload.repairCost !== undefined) updatePayload.repair_cost = Number(payload.repairCost) || 0;
    if (payload.repairVendor !== undefined) updatePayload.repair_vendor = payload.repairVendor || null;
    if (payload.notes !== undefined) updatePayload.notes = payload.notes || null;
    if (payload.status === 'FIXED') {
      updatePayload.returned_date = payload.returnedDate || formatLocalDate();
    }

    const updated = await deviceRepository.updateMaintenanceLogById(id, updatePayload);

    if (payload.deviceId && updated.deviceId && payload.deviceId !== updated.deviceId) {
      throw new AppError(
        'Mã thiết bị không khớp với biên bản bảo trì',
        'DEVICE_ID_MISMATCH',
        400
      );
    }

    const targetDeviceId = updated.deviceId || payload.deviceId;
    if (targetDeviceId && payload.status) {
      const nextStatus =
        payload.status === 'FIXED'
          ? 'AVAILABLE'
          : payload.status === 'CANT_FIX'
          ? 'RETIRED'
          : 'MAINTENANCE';
      await deviceRepository.updateDeviceById(targetDeviceId, { status: nextStatus });
    }

    return updated;
  },

  deleteMaintenanceLog: async (id: string): Promise<void> => {
    return deviceRepository.deleteMaintenanceLogById(id);
  },
};
