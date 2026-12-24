import type { UserRole } from '../models/entities';

export const ROLES: readonly UserRole[] = ['SUPER_ADMIN', 'ADMIN', 'EMPLOYEE'] as const;

export const isSuperAdmin = (role?: string | null): boolean => role === 'SUPER_ADMIN';

export const isAdminOrSuperAdmin = (role?: string | null): boolean =>
  role === 'SUPER_ADMIN' || role === 'ADMIN';

export const isEmployee = (role?: string | null): boolean => role === 'EMPLOYEE';

export const canManageSystem = (role?: string | null): boolean => isAdminOrSuperAdmin(role);

export const canViewFeedbacks = (role?: string | null): boolean => isAdminOrSuperAdmin(role);

export const canManageFeedbackStatus = (role?: string | null): boolean => isSuperAdmin(role);

export const canViewSystemAudit = (role?: string | null): boolean => isSuperAdmin(role);

export const canManageAnnouncements = (role?: string | null): boolean => isAdminOrSuperAdmin(role);

export const canManageAppUpdates = (role?: string | null): boolean => isSuperAdmin(role);

export const canAssignRole = (callerRole?: string | null, targetRole?: string | null): boolean => {
  if (callerRole === 'SUPER_ADMIN') return true;
  if (callerRole === 'ADMIN') return targetRole === 'EMPLOYEE';
  return false;
};

export const getRoleLabel = (role?: string | null): string => {
  switch (role) {
    case 'SUPER_ADMIN':
      return 'Thống Trị (Super Admin)';
    case 'ADMIN':
      return 'Ban Quản Lý (Admin)';
    case 'EMPLOYEE':
    default:
      return 'Thành Viên (CTV)';
  }
};
