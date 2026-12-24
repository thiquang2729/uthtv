import { describe, it, expect } from 'vitest';
import {
  parseUserDepartments,
  userHasDepartment,
  resolveDefaultJobsDeptFilter,
} from './userController';

describe('resolveDefaultJobsDeptFilter', () => {
  it('mặc định chọn đúng ban chính cho ADMIN thuộc 1 ban cụ thể', () => {
    expect(resolveDefaultJobsDeptFilter('ADMIN', 'CONTENT')).toBe('CONTENT');
    expect(resolveDefaultJobsDeptFilter('ADMIN', 'TECHNICAL')).toBe('TECHNICAL');
    expect(resolveDefaultJobsDeptFilter('ADMIN', 'LOGISTICS')).toBe('LOGISTICS');
  });

  it('chọn ban chính đầu tiên khi ADMIN kiêm nhiều ban', () => {
    expect(resolveDefaultJobsDeptFilter('ADMIN', 'CONTENT,TECHNICAL')).toBe('CONTENT');
    expect(resolveDefaultJobsDeptFilter('ADMIN', 'LOGISTICS, CONTENT')).toBe('LOGISTICS');
  });

  it('trả về ALL cho ADMIN có department là ALL hoặc rỗng', () => {
    expect(resolveDefaultJobsDeptFilter('ADMIN', 'ALL')).toBe('ALL');
    expect(resolveDefaultJobsDeptFilter('ADMIN', 'CONTENT,ALL')).toBe('ALL');
    expect(resolveDefaultJobsDeptFilter('ADMIN', '')).toBe('ALL');
    expect(resolveDefaultJobsDeptFilter('ADMIN', null)).toBe('ALL');
    expect(resolveDefaultJobsDeptFilter('ADMIN', undefined)).toBe('ALL');
  });

  it('luôn trả về ALL cho SUPER_ADMIN và EMPLOYEE', () => {
    expect(resolveDefaultJobsDeptFilter('SUPER_ADMIN', 'CONTENT')).toBe('ALL');
    expect(resolveDefaultJobsDeptFilter('SUPER_ADMIN', 'TECHNICAL')).toBe('ALL');
    expect(resolveDefaultJobsDeptFilter('EMPLOYEE', 'CONTENT')).toBe('ALL');
    expect(resolveDefaultJobsDeptFilter(undefined, 'CONTENT')).toBe('ALL');
  });
});

describe('department helpers sanity check', () => {
  it('parseUserDepartments và userHasDepartment khớp đúng ban', () => {
    expect(parseUserDepartments('CONTENT, LOGISTICS')).toEqual(['CONTENT', 'LOGISTICS']);
    expect(userHasDepartment('CONTENT', 'CONTENT')).toBe(true);
    expect(userHasDepartment('CONTENT', 'TECHNICAL')).toBe(false);
    expect(userHasDepartment('CONTENT', 'ALL')).toBe(true);
    expect(userHasDepartment('ALL', 'LOGISTICS')).toBe(true);
  });
});
