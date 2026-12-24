import { describe, expect, it } from 'vitest';
import {
  DEPARTMENT_BRAND_META,
  getDepartmentBrandMeta,
  resolvePrimaryDepartmentCode,
  resolveUserDepartmentTheme,
} from './departmentTheme';

describe('departmentTheme', () => {
  it('always returns default theme for SUPER_ADMIN regardless of department', () => {
    expect(resolveUserDepartmentTheme('SUPER_ADMIN', 'CONTENT')).toBe('default');
    expect(resolveUserDepartmentTheme('SUPER_ADMIN', 'TECHNICAL')).toBe('default');
    expect(resolveUserDepartmentTheme('SUPER_ADMIN', 'LOGISTICS')).toBe('default');
    expect(resolveUserDepartmentTheme('SUPER_ADMIN', 'ALL')).toBe('default');
  });

  it('resolves department theme for EMPLOYEE and ADMIN by primary first department', () => {
    expect(resolveUserDepartmentTheme('EMPLOYEE', 'CONTENT')).toBe('content');
    expect(resolveUserDepartmentTheme('ADMIN', 'CONTENT')).toBe('content');
    expect(resolveUserDepartmentTheme('EMPLOYEE', 'TECHNICAL')).toBe('technical');
    expect(resolveUserDepartmentTheme('ADMIN', 'TECHNICAL')).toBe('technical');
    expect(resolveUserDepartmentTheme('EMPLOYEE', 'LOGISTICS')).toBe('logistics');
    expect(resolveUserDepartmentTheme('ADMIN', 'LOGISTICS')).toBe('logistics');
  });

  it('uses first department when user belongs to multiple departments', () => {
    expect(resolveUserDepartmentTheme('EMPLOYEE', 'CONTENT,TECHNICAL')).toBe('content');
    expect(resolveUserDepartmentTheme('ADMIN', 'TECHNICAL,LOGISTICS')).toBe('technical');
    expect(resolveUserDepartmentTheme('EMPLOYEE', 'LOGISTICS,CONTENT')).toBe('logistics');
  });

  it('falls back to default theme for ALL or empty department', () => {
    expect(resolveUserDepartmentTheme('EMPLOYEE', 'ALL')).toBe('default');
    expect(resolveUserDepartmentTheme('ADMIN', 'ALL')).toBe('default');
    expect(resolveUserDepartmentTheme('EMPLOYEE', '')).toBe('default');
    expect(resolveUserDepartmentTheme('EMPLOYEE', null)).toBe('default');
  });

  it('maps legacy/Vietnamese department aliases to canonical codes', () => {
    expect(resolvePrimaryDepartmentCode('MC')).toBe('CONTENT');
    expect(resolvePrimaryDepartmentCode('DESIGN')).toBe('TECHNICAL');
    expect(resolvePrimaryDepartmentCode('Ban Biên Tập')).toBe('CONTENT');
    expect(resolvePrimaryDepartmentCode('Ban Kỹ Thuật')).toBe('TECHNICAL');
    expect(resolvePrimaryDepartmentCode('Ban Hậu Cần')).toBe('LOGISTICS');
  });

  it('exposes exact brand hex colors for all 3 departments', () => {
    expect(DEPARTMENT_BRAND_META.CONTENT.hex).toBe('#C86419');
    expect(DEPARTMENT_BRAND_META.TECHNICAL.hex).toBe('#1D5FA7');
    expect(DEPARTMENT_BRAND_META.LOGISTICS.hex).toBe('#0D9488');
    expect(getDepartmentBrandMeta('CONTENT')?.colorName).toBe('Nâu cam');
    expect(getDepartmentBrandMeta('TECHNICAL')?.colorName).toBe('Xanh lam');
    expect(getDepartmentBrandMeta('LOGISTICS')?.colorName).toBe('Teal');
    expect(getDepartmentBrandMeta('ALL')).toBeNull();
  });
});
