import { describe, expect, it } from 'vitest';
import {
  canAssignRole,
  canManageAnnouncements,
  canManageAppUpdates,
  canManageFeedbackStatus,
  canManageSystem,
  canViewFeedbacks,
  canViewSystemAudit,
  isEmployee,
  isSuperAdmin,
  ROLES,
} from './permissions';

describe('permissions', () => {
  it.each(ROLES)('SUPER_ADMIN can assign %s', (role) => {
    expect(canAssignRole('SUPER_ADMIN', role)).toBe(true);
  });

  it.each(ROLES)('ADMIN can only assign EMPLOYEE, target=%s', (role) => {
    expect(canAssignRole('ADMIN', role)).toBe(role === 'EMPLOYEE');
  });

  it.each([null, undefined, '', 'UNKNOWN', 'EMPLOYEE'])('denies management to %s', (role) => {
    expect(canManageSystem(role)).toBe(false);
    expect(canAssignRole(role, 'ADMIN')).toBe(false);
    expect(isSuperAdmin(role)).toBe(false);
    expect(canViewFeedbacks(role)).toBe(false);
    expect(canManageFeedbackStatus(role)).toBe(false);
  });

  it('allows system management for both admin roles', () => {
    expect(canManageSystem('ADMIN')).toBe(true);
    expect(canManageSystem('SUPER_ADMIN')).toBe(true);
    expect(isEmployee('EMPLOYEE')).toBe(true);
    expect(isEmployee('ADMIN')).toBe(false);
  });

  it('allows ADMIN and SUPER_ADMIN to read feedbacks, but only SUPER_ADMIN to update status', () => {
    expect(canViewFeedbacks('ADMIN')).toBe(true);
    expect(canViewFeedbacks('SUPER_ADMIN')).toBe(true);
    expect(canViewFeedbacks('EMPLOYEE')).toBe(false);

    expect(canManageFeedbackStatus('SUPER_ADMIN')).toBe(true);
    expect(canManageFeedbackStatus('ADMIN')).toBe(false);
    expect(canManageFeedbackStatus('EMPLOYEE')).toBe(false);

    expect(canViewSystemAudit('SUPER_ADMIN')).toBe(true);
    expect(canViewSystemAudit('ADMIN')).toBe(false);
    expect(canViewSystemAudit('EMPLOYEE')).toBe(false);
    expect(canViewSystemAudit(null)).toBe(false);

    expect(canManageAnnouncements('SUPER_ADMIN')).toBe(true);
    expect(canManageAnnouncements('ADMIN')).toBe(true);
    expect(canManageAnnouncements('EMPLOYEE')).toBe(false);

    expect(canManageAppUpdates('SUPER_ADMIN')).toBe(true);
    expect(canManageAppUpdates('ADMIN')).toBe(false);
    expect(canManageAppUpdates('EMPLOYEE')).toBe(false);
  });
});
