import { authController } from './authController';
import { userController } from './userController';
import { jobController, evaluateAssignmentCompletionReadiness } from './jobController';
import { deviceController } from './deviceController';
import { payrollController } from './payrollController';
import { catalogController } from './catalogController';
import { notificationController } from './notificationController';
import { auditController } from './auditController';

export {
  authController,
  userController,
  jobController,
  evaluateAssignmentCompletionReadiness,
  deviceController,
  payrollController,
  catalogController,
  notificationController,
  auditController,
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
