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
} from './jobController';
import { deviceController } from './deviceController';
import { payrollController } from './payrollController';
import { catalogController } from './catalogController';
import { notificationController } from './notificationController';
import { auditController } from './auditController';
import { jobLevelController } from './jobLevelController';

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
  deviceController,
  payrollController,
  catalogController,
  notificationController,
  auditController,
  jobLevelController,
};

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
