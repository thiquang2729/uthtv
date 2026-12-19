import { authController } from './authController';
import {
  userController,
  parseUserDepartments,
  userHasDepartment,
  formatUserDepartmentsLabel,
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
  jobLevelController,
  JOB_LEVEL_DEPARTMENTS,
  JOB_LEVEL_DEPARTMENT_META,
  resolveJobLevelDepartment,
} from './jobLevelController';
import {
  honorQuoteController,
  getPreviousMonthPeriod,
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
  jobLevelController,
  JOB_LEVEL_DEPARTMENTS,
  JOB_LEVEL_DEPARTMENT_META,
  resolveJobLevelDepartment,
  honorQuoteController,
  getPreviousMonthPeriod,
  feedbackController,
  FEEDBACK_CATEGORY_META,
  FEEDBACK_STATUS_META,
  FEEDBACK_MAX_IMAGES,
  FEEDBACK_MAX_IMAGE_SIZE_BYTES,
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
export const jobLevelsApi = jobLevelController;
export const honorQuotesApi = honorQuoteController;
export const feedbackApi = feedbackController;
