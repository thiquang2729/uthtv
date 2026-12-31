import { payrollRepository } from '../models/repositories/payrollRepository';
import { jobEditPatch, type JobEditValues } from '../utils/jobEdit';
import dayjs from 'dayjs';
import { jobRepository } from '../models/repositories/jobRepository';
import type { Job, JobAssignment, JobMediaDeliverable, DeviceAssignment } from '../models/entities';
import { AppError } from '../core/errors';
import { jobLevelController } from './jobLevelController';
import { isAssignmentCompleted, throwAssignmentCompletedLock } from '../core/assignmentLock';
import { isValidProofUrl } from '../utils/proofStorage';

export { isAssignmentCompleted, isUserLockedInJob } from '../core/assignmentLock';

/** Chặn mọi thao tác trên phân công đã ấn "Hoàn thành Job". */
const ensureAssignmentNotCompleted = async (assignmentId: string): Promise<void> => {
  if (!assignmentId) return;
  const current = await jobRepository.findAssignmentById(assignmentId);
  if (isAssignmentCompleted(current)) {
    throwAssignmentCompletedLock();
  }
};

export interface AssignmentCompletionReadiness {
  hasEventCheckIn: boolean;
  hasEventCheckOut: boolean;
  userDevices: DeviceAssignment[];
  allDevicesCheckedIn: boolean;
  allDevicesCheckedOut: boolean;
  allDevicesReady: boolean;
  canComplete: boolean;
  missingReasons: string[];
}

export const evaluateAssignmentCompletionReadiness = (
  assignment: JobAssignment,
  jobDeviceAssignments: DeviceAssignment[] = []
): AssignmentCompletionReadiness => {
  const hasEventCheckIn = Boolean(assignment.checkInAt && assignment.checkInProofUrl?.trim());
  const hasEventCheckOut = Boolean(assignment.checkOutAt && assignment.checkOutProofUrl?.trim());

  const userDevices = (jobDeviceAssignments || []).filter(
    (da) => da.operatorId === assignment.userId && da.isActive !== false
  );

  const allDevicesCheckedIn = userDevices.every((da) =>
    Boolean(da.checkInAt && da.checkInProofUrl?.trim())
  );
  const allDevicesCheckedOut = userDevices.every(
    (da) =>
      (da.status === 'RETURNED' || da.status === 'ISSUE') &&
      Boolean(da.checkOutProofUrl?.trim())
  );

  const allDevicesReady =
    userDevices.length === 0 || (allDevicesCheckedIn && allDevicesCheckedOut);

  const missingReasons: string[] = [];
  if (!hasEventCheckIn) {
    missingReasons.push('Chưa Check-in vị trí có mặt tại sự kiện (kèm link Timemark Drive)');
  }
  if (!hasEventCheckOut) {
    missingReasons.push('Chưa Check-out rời sự kiện (kèm link Timemark Drive)');
  }
  if (userDevices.length > 0 && !allDevicesCheckedIn) {
    missingReasons.push('Chưa Check-in nhận thiết bị bằng Timemark Drive');
  }
  if (userDevices.length > 0 && !allDevicesCheckedOut) {
    missingReasons.push('Chưa Check-out hoàn trả thiết bị bằng Timemark Drive');
  }

  return {
    hasEventCheckIn,
    hasEventCheckOut,
    userDevices,
    allDevicesCheckedIn,
    allDevicesCheckedOut,
    allDevicesReady,
    canComplete: hasEventCheckIn && hasEventCheckOut && allDevicesReady,
    missingReasons,
  };
};

export const normalizeJobDateStr = (raw?: string | null): string => {
  if (!raw) return '';
  const str = String(raw).trim();
  const isoMatch = /^(\d{4}-\d{2}-\d{2})/.exec(str);
  if (isoMatch) return isoMatch[1];
  const parsed = dayjs(str);
  return parsed.isValid() ? parsed.format('YYYY-MM-DD') : '';
};

export const getJobEffectiveEndDate = (
  job?: Pick<Job, 'date' | 'endDate'> | null
): string => {
  if (!job) return '';
  return normalizeJobDateStr(job.endDate) || normalizeJobDateStr(job.date);
};

export const isJobPastDate = (
  job?: Pick<Job, 'date' | 'endDate'> | null,
  referenceDateStr?: string
): boolean => {
  const effectiveEndDate = getJobEffectiveEndDate(job);
  if (!effectiveEndDate) return false;
  const todayStr = referenceDateStr
    ? normalizeJobDateStr(referenceDateStr)
    : dayjs().format('YYYY-MM-DD');
  return Boolean(todayStr) && effectiveEndDate < todayStr;
};

export const normalizeJobTitle = (str: string = ''): string => {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
};

export const PERSONAL_DEVICE_BONUS_RATE = 0.15; // +15% nếu sử dụng thiết bị cá nhân

export const isLogisticsRole = (role?: string | null): boolean => {
  if (!role) return false;
  const upper = role.trim().toUpperCase();
  return upper === 'LOGISTICS' || upper.includes('HẬU CẦN') || upper.includes('HAU CAN');
};

export const checkUserUsesPersonalDevice = (
  userId: string,
  jobDeviceAssignments: DeviceAssignment[] = []
): boolean => {
  return jobDeviceAssignments.some(
    (da) =>
      da.operatorId === userId &&
      da.isActive !== false &&
      (da.ownershipType === 'PERSONAL' || da.device?.ownership === 'PERSONAL')
  );
};

export const calculateJobPayWithDeviceAllowance = (
  basePay: number,
  hasPersonalDevice: boolean
): number => {
  if (!hasPersonalDevice || basePay <= 0) return basePay;
  return Math.round(basePay * (1 + PERSONAL_DEVICE_BONUS_RATE));
};

export const hasJobCompletedCrew = (job?: Partial<Job> | null): boolean => {
  if (!job) return false;
  const jobStatusUpper = (job.status || '').toUpperCase();
  if (jobStatusUpper === 'COMPLETED' || jobStatusUpper === 'APPROVED') {
    return true;
  }
  if (!job.assignments || job.assignments.length === 0) {
    return false;
  }
  return job.assignments.some(
    (a) =>
      a.isActive !== false &&
      (a.status === 'APPROVED' || (Boolean(a.completedAt) && a.status !== 'REJECTED'))
  );
};

export const jobController = {
  evaluateAssignmentCompletionReadiness,
  getJobs: async (params?: {
    month?: number;
    year?: number;
    date?: string;
    campaignId?: string;
    userId?: string;
  }): Promise<Job[]> => {
    return jobRepository.findJobs(params);
  },

  getCampaigns: async () => {
    return jobRepository.findCampaigns();
  },

  createCampaign: async (data: {
    name: string;
    description?: string;
    startDate?: string;
    endDate?: string;
  }) => {
    return jobRepository.insertCampaign({
      name: data.name,
      description: data.description || null,
      start_date: data.startDate || null,
      end_date: data.endDate || null,
    });
  },

  deleteCampaign: async (id: string): Promise<void> => {
    return jobRepository.deleteCampaignById(id);
  },

  createJob: async (jobData: any): Promise<Job> => {
    const cleanTitle = (jobData.title || '').trim();
    if (!cleanTitle) {
      throw new AppError('Tên Job không được để trống!', 'INVALID_TITLE', 400);
    }
    const targetDate = jobData.date;
    if (!targetDate) {
      throw new AppError('Ngày thực hiện Job không được để trống!', 'INVALID_DATE', 400);
    }

    // Kiểm tra chống tạo trùng Job cùng ngày
    const existingJobs = await jobRepository.findJobs({ date: targetDate });
    const normalizedNew = normalizeJobTitle(cleanTitle);

    const duplicate = existingJobs.find(
      (j) => j.isActive !== false && normalizeJobTitle(j.title) === normalizedNew
    );

    if (duplicate) {
      throw new AppError(
        `Job "${duplicate.title}" đã tồn tại vào ngày ${targetDate}! Vui lòng tham gia Job hiện có thay vì tạo trùng lặp.`,
        'JOB_ALREADY_EXISTS',
        409
      );
    }

    let finalShiftTime: string | null = jobData.shiftTime ? String(jobData.shiftTime).trim() : null;
    if (jobData.endDate && jobData.endDate !== targetDate) {
      const [y, m, d] = String(jobData.endDate).split('-');
      const formattedEnd = d && m && y ? `${d}/${m}/${y}` : String(jobData.endDate);
      const endSuffix = `· Đến ${formattedEnd}`;
      if (finalShiftTime && !finalShiftTime.includes('· Đến')) {
        finalShiftTime = `${finalShiftTime} ${endSuffix}`;
      } else if (!finalShiftTime) {
        finalShiftTime = endSuffix;
      }
    }

    return jobRepository.insertJob({
      date: targetDate,
      end_date: jobData.endDate || null,
      title: cleanTitle,
      description: jobData.description ? String(jobData.description).trim() : null,
      location: jobData.location || null,
      shift_time: finalShiftTime,
      campaign_id: jobData.campaignId || null,
      drive_folder_url: jobData.driveFolderUrl || null,
      level: jobData.level || 'OTHER',
      max_participants:
        jobData.maxParticipants != null && Number(jobData.maxParticipants) > 0
          ? Number(jobData.maxParticipants)
          : null,
      department: jobData.department || 'TECHNICAL',
    });
  },

  editJobDetails: async (job: Job, values: JobEditValues): Promise<boolean> => {
    const patch = jobEditPatch(job, values);
    if (!Object.keys(patch).length) return false;
    const source = dayjs(job.date);
    const target = dayjs(values.date);
    const periods = source.isSame(target, 'month') ? [source] : [source, target];
    for (const period of periods) {
      if (await payrollRepository.isPeriodLockedRpc(period.month() + 1, period.year())) {
        throw new AppError(`Bảng lương tháng ${period.format('MM/YYYY')} đã khóa. Không thể sửa Job.`, 'PERIOD_LOCKED', 409);
      }
    }
    if (patch.title || patch.date) {
      const title = normalizeJobTitle(patch.title ?? job.title);
      const sameDay = await jobRepository.findJobs({ date: patch.date ?? job.date });
      if (sameDay.some(other => other.id !== job.id && other.isActive !== false &&
        normalizeJobTitle(other.title) === title)) {
        throw new AppError('Đã có Job cùng tên vào ngày này.', 'JOB_ALREADY_EXISTS', 409);
      }
    }
    await jobController.updateJob(job.id, patch);
    return true;
  },

  updateJob: async (id: string, jobData: any): Promise<Job> => {
    return jobRepository.updateJobById(id, {
      title: jobData.title,
      date: jobData.date,
      end_date:
        jobData.endDate !== undefined
          ? jobData.endDate
            ? String(jobData.endDate).trim()
            : null
          : undefined,
      description:
        jobData.description !== undefined
          ? jobData.description
            ? String(jobData.description).trim()
            : null
          : undefined,
      location: jobData.location,
      shift_time: jobData.shiftTime,
      campaign_id: jobData.campaignId,
      drive_folder_url: jobData.driveFolderUrl,
      level: jobData.level,
      max_participants:
        jobData.maxParticipants !== undefined
          ? jobData.maxParticipants
            ? Number(jobData.maxParticipants)
            : null
          : undefined,
      department: jobData.department,
      status: jobData.status,
    });
  },

  completeJob: async (id: string, isCompleted: boolean = true): Promise<Job> => {
    return jobRepository.updateJobById(id, {
      status: isCompleted ? 'COMPLETED' : 'PUBLISHED',
    });
  },

  completeJobWithCrew: async (
    job: Pick<Job, 'id' | 'level' | 'department' | 'assignments' | 'deviceAssignments'>
  ): Promise<{ job: Job; completedCrewCount: number }> => {
    if (!job?.id) {
      throw new AppError('Thiếu mã Job để xác nhận hoàn thành!', 'INVALID_JOB_ID', 400);
    }

    const sourceJob =
      job.assignments !== undefined
        ? job
        : (await jobRepository.findJobById(job.id)) || job;

    const pendingAssignments = (sourceJob.assignments || []).filter(
      (a) =>
        a.isActive !== false &&
        a.status !== 'REJECTED' &&
        !isAssignmentCompleted(a)
    );
    const jobDevices = sourceJob.deviceAssignments || [];

    let completedCrewCount = 0;
    for (const assignment of pendingAssignments) {
      await jobController.completeAssignment(assignment, jobDevices, {
        isSuperAdminOverride: true,
        jobLevel: sourceJob.level,
        jobDepartment: sourceJob.department,
      });
      completedCrewCount += 1;
    }

    const updatedJob = await jobRepository.updateJobById(job.id, {
      status: 'COMPLETED',
    });

    return { job: updatedJob, completedCrewCount };
  },

  updateJobLevel: async (
    job: Pick<Job, 'id' | 'level' | 'department' | 'assignments' | 'deviceAssignments'>,
    newLevel: string
  ): Promise<{ job: Job; updatedAssignmentsCount: number }> => {
    const cleanLevel = (newLevel || '').trim().toUpperCase();
    if (!job?.id) {
      throw new AppError('Thiếu mã Job để cập nhật cấp độ!', 'INVALID_JOB_ID', 400);
    }
    if (!cleanLevel) {
      throw new AppError('Cấp độ Job không được để trống!', 'INVALID_JOB_LEVEL', 400);
    }

    const updatedJob = await jobRepository.updateJobById(job.id, {
      level: cleanLevel,
    });

    const sourceJob =
      job.assignments !== undefined
        ? job
        : (await jobRepository.findJobById(job.id)) || job;

    const activeAssignments = (sourceJob.assignments || []).filter(
      (a) => a.isActive !== false && a.status !== 'REJECTED'
    );
    const jobDevices = sourceJob.deviceAssignments || [];
    const targetDepartment = sourceJob.department || updatedJob.department;

    let updatedAssignmentsCount = 0;
    for (const assignment of activeAssignments) {
      const baseRate = jobLevelController.getRateForLevelSync(
        cleanLevel,
        targetDepartment,
        assignment.role
      );
      if (baseRate <= 0) continue;

      const hasPersonal = checkUserUsesPersonalDevice(assignment.userId, jobDevices);
      const nextDailyPay = calculateJobPayWithDeviceAllowance(baseRate, hasPersonal);

      if (Number(assignment.dailyPay) !== nextDailyPay) {
        await jobRepository.updateAssignmentById(assignment.id, {
          daily_pay: nextDailyPay,
        });
        updatedAssignmentsCount += 1;
      }
    }

    return { job: updatedJob, updatedAssignmentsCount };
  },

  deleteJob: async (id: string, existingJob?: Partial<Job> | null): Promise<void> => {
    if (existingJob && hasJobCompletedCrew(existingJob)) {
      throw new AppError(
        'Không thể xóa Job vì đã có nhân sự hoàn thành công việc!',
        'JOB_HAS_COMPLETED_ASSIGNMENTS',
        400
      );
    }
    return jobRepository.deleteJobById(id);
  },

  joinJob: async (jobId: string, assignment: {
    userId: string;
    role: string;
    roleTitle?: string;
    dailyPay: number;
    deviceId?: string;
  }): Promise<{ assignmentId: string; deviceId?: string }> => {
    const { deviceId, ...member } = assignment;
    if (!deviceId) {
      const created = await jobController.assignUser(jobId, { ...member, status: 'PENDING' });
      return { assignmentId: created.id };
    }
    const assignmentId = await jobRepository.joinWithDevice({ ...member, jobId, deviceId });
    return { assignmentId, deviceId };
  },

  assignUser: async (jobId: string, assignmentData: any): Promise<JobAssignment> => {
    const targetJob = await jobRepository.findJobById(jobId);
    if (!targetJob || targetJob.isActive === false) {
      throw new AppError(
        'Job không tồn tại hoặc đã bị xóa, không thể nhận thêm nhân sự tham gia!',
        'JOB_NOT_FOUND',
        404
      );
    }

    if (targetJob.status === 'COMPLETED') {
      throw new AppError(
        'Job này đã hoàn thành (Xong Job), không thể nhận thêm nhân sự tham gia!',
        'JOB_ALREADY_COMPLETED',
        400
      );
    }

    if (isJobPastDate(targetJob)) {
      throw new AppError(
        'Job này đã qua ngày thực hiện, không thể nhận thêm nhân sự tham gia!',
        'JOB_EXPIRED_DATE',
        400
      );
    }

    return jobRepository.insertAssignment({
      job_id: jobId,
      user_id: assignmentData.userId,
      role: assignmentData.role,
      role_title: assignmentData.roleTitle || null,
      daily_pay: Number(assignmentData.dailyPay) || 0,
      status: assignmentData.status || 'APPROVED',
    });
  },

  updateAssignment: async (id: string, assignmentData: any): Promise<JobAssignment> => {
    const payload: Record<string, any> = {};
    if (assignmentData.role !== undefined) payload.role = assignmentData.role;
    if (assignmentData.roleTitle !== undefined) payload.role_title = assignmentData.roleTitle;
    if (assignmentData.dailyPay !== undefined) payload.daily_pay = Number(assignmentData.dailyPay) || 0;
    if (assignmentData.status !== undefined) payload.status = assignmentData.status;
    if (assignmentData.checkInAt !== undefined) payload.check_in_at = assignmentData.checkInAt;
    if (assignmentData.checkInLocation !== undefined) payload.check_in_location = assignmentData.checkInLocation;
    if (assignmentData.checkInProofUrl !== undefined) payload.check_in_proof_url = assignmentData.checkInProofUrl;
    if (assignmentData.checkOutAt !== undefined) payload.check_out_at = assignmentData.checkOutAt;
    if (assignmentData.checkOutLocation !== undefined) payload.check_out_location = assignmentData.checkOutLocation;
    if (assignmentData.checkOutProofUrl !== undefined) payload.check_out_proof_url = assignmentData.checkOutProofUrl;
    if (assignmentData.completedAt !== undefined) payload.completed_at = assignmentData.completedAt;
    if (assignmentData.isSuperAdminOverride !== undefined) {
      payload.is_super_admin_override = Boolean(assignmentData.isSuperAdminOverride);
    }

    return jobRepository.updateAssignmentById(id, payload);
  },

  checkInAssignment: async (
    assignmentId: string,
    data: { proofUrl: string; location?: string; checkInAt?: string }
  ): Promise<JobAssignment> => {
    const cleanUrl = (data.proofUrl || '').trim();
    if (!cleanUrl) {
      throw new AppError('Vui lòng nhập link ảnh / thư mục Timemark Check-in trên Google Drive!', 'MISSING_PROOF_URL', 400);
    }
    if (!isValidProofUrl(cleanUrl)) {
      throw new AppError('Đường dẫn hoặc ảnh minh chứng Check-in không hợp lệ hoặc không an toàn!', 'INVALID_PROOF_URL', 400);
    }
    await ensureAssignmentNotCompleted(assignmentId);
    return jobRepository.updateAssignmentById(assignmentId, {
      check_in_at: data.checkInAt || new Date().toISOString(),
      check_in_location: data.location?.trim() || null,
      check_in_proof_url: cleanUrl,
    });
  },

  checkOutAssignment: async (
    assignmentId: string,
    data: { proofUrl: string; location?: string; checkOutAt?: string }
  ): Promise<JobAssignment> => {
    const cleanUrl = (data.proofUrl || '').trim();
    if (!cleanUrl) {
      throw new AppError('Vui lòng nhập link ảnh / thư mục Timemark Check-out trên Google Drive!', 'MISSING_PROOF_URL', 400);
    }
    if (!isValidProofUrl(cleanUrl)) {
      throw new AppError('Đường dẫn hoặc ảnh minh chứng Check-out không hợp lệ hoặc không an toàn!', 'INVALID_PROOF_URL', 400);
    }
    await ensureAssignmentNotCompleted(assignmentId);
    return jobRepository.updateAssignmentById(assignmentId, {
      check_out_at: data.checkOutAt || new Date().toISOString(),
      check_out_location: data.location?.trim() || null,
      check_out_proof_url: cleanUrl,
    });
  },

  clearAssignmentProof: async (
    assignmentId: string,
    type: 'CHECKIN' | 'CHECKOUT'
  ): Promise<JobAssignment> => {
    if (!assignmentId) {
      throw new AppError('Thiếu mã phân công công việc!', 'MISSING_ASSIGNMENT_ID', 400);
    }
    await ensureAssignmentNotCompleted(assignmentId);
    if (type === 'CHECKIN') {
      return jobRepository.updateAssignmentById(assignmentId, {
        check_in_at: null,
        check_in_location: null,
        check_in_proof_url: null,
      });
    }
    if (type === 'CHECKOUT') {
      return jobRepository.updateAssignmentById(assignmentId, {
        check_out_at: null,
        check_out_location: null,
        check_out_proof_url: null,
      });
    }
    throw new AppError('Loại minh chứng không hợp lệ!', 'INVALID_PROOF_TYPE', 400);
  },

  completeAssignment: async (
    assignment: JobAssignment,
    jobDeviceAssignments: DeviceAssignment[] = [],
    options?: {
      isSuperAdminOverride?: boolean;
      jobLevel?: string;
      jobDepartment?: string;
      hasPersonalDevice?: boolean;
      skipDailyPayUpdate?: boolean;
    }
  ): Promise<JobAssignment> => {
    if (isAssignmentCompleted(assignment)) {
      throwAssignmentCompletedLock();
    }
    if (assignment.status === 'REJECTED' && !options?.isSuperAdminOverride) {
      throw new AppError(
        'Phân công này đã bị từ chối, không thể tự hoàn thành!',
        'ASSIGNMENT_REJECTED',
        400
      );
    }
    const readiness = evaluateAssignmentCompletionReadiness(assignment, jobDeviceAssignments);
    if (!readiness.canComplete && !options?.isSuperAdminOverride) {
      throw new AppError(
        `Chưa đủ điều kiện hoàn thành Job: ${readiness.missingReasons.join('; ')}`,
        'INCOMPLETE_CHECKIN_CHECKOUT',
        400
      );
    }

    const payload: Record<string, any> = {
      status: 'APPROVED',
      completed_at: new Date().toISOString(),
      is_super_admin_override: Boolean(options?.isSuperAdminOverride && !readiness.canComplete),
    };

    if (!options?.skipDailyPayUpdate) {
      const hasPersonalDevice =
        options?.hasPersonalDevice !== undefined
          ? Boolean(options.hasPersonalDevice)
          : checkUserUsesPersonalDevice(assignment.userId, jobDeviceAssignments);

      // Tự động gán mức thù lao đúng theo Ban & Cấp Độ (Level) của Job khi hoàn thành (+15% nếu dùng thiết bị cá nhân)
      const targetLevel = options?.jobLevel || assignment.job?.level;
      const targetDepartment = options?.jobDepartment || assignment.job?.department;
      if (targetLevel) {
        const levelRate = jobLevelController.getRateForLevelSync(
          targetLevel,
          targetDepartment,
          assignment.role
        );
        if (levelRate > 0) {
          const finalRate = calculateJobPayWithDeviceAllowance(levelRate, hasPersonalDevice);
          if (!assignment.dailyPay || Number(assignment.dailyPay) === 0 || assignment.dailyPay === levelRate) {
            payload.daily_pay = finalRate;
          }
        }
      } else if (hasPersonalDevice && assignment.dailyPay > 0) {
        payload.daily_pay = calculateJobPayWithDeviceAllowance(assignment.dailyPay, true);
      }
    }

    return jobRepository.updateAssignmentById(assignment.id, payload);
  },

  removeAssignment: async (id: string, options?: { selfLeave?: boolean }): Promise<void> => {
    // Nhân sự tự rời Job: không cho phép nếu đã ấn Hoàn thành Job
    if (options?.selfLeave) {
      await ensureAssignmentNotCompleted(id);
    }
    return jobRepository.deleteAssignmentById(id);
  },

  getDeliverables: async (jobId: string): Promise<JobMediaDeliverable[]> => {
    return jobRepository.findDeliverablesByJob(jobId);
  },

  addDeliverable: async (jobId: string, data: {
    title: string;
    driveUrl: string;
    editorId?: string;
    status?: string;
    publishedUrl?: string;
    notes?: string;
  }): Promise<JobMediaDeliverable> => {
    return jobRepository.insertDeliverable({
      job_id: jobId,
      title: data.title,
      drive_url: data.driveUrl,
      editor_id: data.editorId || null,
      status: data.status || 'RAW',
      published_url: data.publishedUrl || null,
      notes: data.notes || null,
    });
  },

  updateDeliverable: async (
    id: string,
    data: {
      title?: string;
      driveUrl?: string;
      status?: 'RAW' | 'EDITING' | 'APPROVED' | 'PUBLISHED';
      publishedUrl?: string;
      notes?: string;
    }
  ): Promise<JobMediaDeliverable> => {
    const payload: Record<string, any> = {};
    if (data.title !== undefined) payload.title = data.title;
    if (data.driveUrl !== undefined) payload.drive_url = data.driveUrl;
    if (data.status !== undefined) payload.status = data.status;
    if (data.publishedUrl !== undefined) payload.published_url = data.publishedUrl || null;
    if (data.notes !== undefined) payload.notes = data.notes || null;
    return jobRepository.updateDeliverableById(id, payload);
  },

  deleteDeliverable: async (id: string): Promise<void> => {
    return jobRepository.deleteDeliverableById(id);
  },
};
