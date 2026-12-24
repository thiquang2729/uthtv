import { authController } from './authController';
import {
  userController,
  parseUserDepartments,
  userHasDepartment,
  formatUserDepartmentsLabel,
  resolveDefaultJobsDeptFilter,
} from './userController';
import {
  jobController,
  evaluateAssignmentCompletionReadiness,
  checkUserUsesPersonalDevice,
  PERSONAL_DEVICE_BONUS_RATE,
  calculateJobPayWithDeviceAllowance,
  isLogisticsRole,
  hasJobCompletedCrew,
  getJobEffectiveEndDate,
  isJobPastDate,
} from './jobController';
import { deviceController } from './deviceController';
import { payrollController } from './payrollController';
import { catalogController } from './catalogController';
import { notificationController } from './notificationController';
import { auditController } from './auditController';
import {
  SYSTEM_AUDIT_RESOURCE_LABELS,
  classifyDbOperation,
  extractAuditFieldDiffs,
  evaluateSensitiveAuditEvent,
  parseRawAuditEvent,
  evaluateSessionAuditRows,
  detectBusinessAnomalies,
  buildSecurityHealthChecks,
  type DbChangeOperation,
  type AuditFieldDiff,
  type SystemAuditEvent,
  type SessionAuditRow,
  type BusinessAnomalyItem,
  type SecurityHealthCheckItem,
  type SystemAuditSnapshot,
} from './systemAuditController';
import { systemAuditRepository } from '../models/repositories/systemAuditRepository';
import {
  jobLevelController,
  JOB_LEVEL_DEPARTMENTS,
  JOB_LEVEL_DEPARTMENT_META,
  resolveJobLevelDepartment,
} from './jobLevelController';
import {
  honorQuoteController,
  getPreviousMonthPeriod,
  HONOR_SPEC_ORDER,
  HONOR_SPEC_META,
  resolveAssignmentHonorSpec,
  isHonorAssignmentCompleted,
  computeMonthlyTopHonors,
  type MonthlyTopHonorItem,
  type MonthlyTopHonorsPayload,
  type HonorSpecCode,
} from './honorQuoteController';
import {
  feedbackController,
  FEEDBACK_CATEGORY_META,
  FEEDBACK_STATUS_META,
  FEEDBACK_MAX_IMAGES,
  FEEDBACK_MAX_IMAGE_SIZE_BYTES,
} from './feedbackController';
import {
  announcementController,
  ANNOUNCEMENT_CATEGORY_META,
  ANNOUNCEMENT_DEPARTMENT_OPTIONS,
  ANNOUNCEMENTS_UPDATED_EVENT,
  emitAnnouncementsUpdated,
  formatAnnouncementTargetLabel,
  getAnnouncementStatus,
  isAnnouncementEligibleForPopup,
  isAnnouncementVisibleInBell,
  isUserTargetedByAnnouncement,
} from './announcementController';

import {
  isAssignmentCompleted,
  isUserLockedInJob,
  isOperatorDoneInJob,
  ASSIGNMENT_COMPLETED_LOCK_MESSAGE,
} from '../core/assignmentLock';

export {
  authController,
  userController,
  parseUserDepartments,
  userHasDepartment,
  formatUserDepartmentsLabel,
  resolveDefaultJobsDeptFilter,
  jobController,
  evaluateAssignmentCompletionReadiness,
  checkUserUsesPersonalDevice,
  PERSONAL_DEVICE_BONUS_RATE,
  calculateJobPayWithDeviceAllowance,
  isLogisticsRole,
  hasJobCompletedCrew,
  getJobEffectiveEndDate,
  isJobPastDate,
  deviceController,
  payrollController,
  catalogController,
  notificationController,
  auditController,
  SYSTEM_AUDIT_RESOURCE_LABELS,
  classifyDbOperation,
  extractAuditFieldDiffs,
  evaluateSensitiveAuditEvent,
  parseRawAuditEvent,
  evaluateSessionAuditRows,
  detectBusinessAnomalies,
  buildSecurityHealthChecks,
  type DbChangeOperation,
  type AuditFieldDiff,
  type SystemAuditEvent,
  type SessionAuditRow,
  type BusinessAnomalyItem,
  type SecurityHealthCheckItem,
  type SystemAuditSnapshot,
  jobLevelController,
  JOB_LEVEL_DEPARTMENTS,
  JOB_LEVEL_DEPARTMENT_META,
  resolveJobLevelDepartment,
  honorQuoteController,
  getPreviousMonthPeriod,
  HONOR_SPEC_ORDER,
  HONOR_SPEC_META,
  resolveAssignmentHonorSpec,
  isHonorAssignmentCompleted,
  computeMonthlyTopHonors,
  feedbackController,
  FEEDBACK_CATEGORY_META,
  FEEDBACK_STATUS_META,
  FEEDBACK_MAX_IMAGES,
  FEEDBACK_MAX_IMAGE_SIZE_BYTES,
  announcementController,
  ANNOUNCEMENT_CATEGORY_META,
  ANNOUNCEMENT_DEPARTMENT_OPTIONS,
  ANNOUNCEMENTS_UPDATED_EVENT,
  emitAnnouncementsUpdated,
  formatAnnouncementTargetLabel,
  getAnnouncementStatus,
  isAnnouncementEligibleForPopup,
  isAnnouncementVisibleInBell,
  isUserTargetedByAnnouncement,
  isAssignmentCompleted,
  isUserLockedInJob,
  isOperatorDoneInJob,
  ASSIGNMENT_COMPLETED_LOCK_MESSAGE,
};

export type { MonthlyTopHonorItem, MonthlyTopHonorsPayload, HonorSpecCode };

export const authApi = {
  ...authController,
  ...userController,
};

export const jobsApi = jobController;
export const devicesApi = deviceController;
export const payrollApi = payrollController;
export const catalogApi = catalogController;
export const notificationApi = notificationController;
export const auditApi = auditController;
export const systemAuditApi = systemAuditRepository;
export const jobLevelsApi = jobLevelController;
export const honorQuotesApi = honorQuoteController;
export const feedbackApi = feedbackController;
export const announcementApi = announcementController;
