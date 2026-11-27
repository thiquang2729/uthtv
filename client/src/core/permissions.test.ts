import { describe, expect, it } from 'vitest';
import { canAssignRole, canManageSystem, isEmployee, isSuperAdmin, ROLES } from './permissions';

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
  });

  it('allows system management for both admin roles', () => {
    expect(canManageSystem('ADMIN')).toBe(true);
    expect(canManageSystem('SUPER_ADMIN')).toBe(true);
    expect(isEmployee('EMPLOYEE')).toBe(true);
    expect(isEmployee('ADMIN')).toBe(false);
  });
});
