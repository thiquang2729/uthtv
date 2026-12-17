import { describe, it, expect } from 'vitest';
import { getInitials } from './utils';

describe('getInitials', () => {
  it('extracts clean initials from Vietnamese names without punctuation/numbers', () => {
    expect(getInitials('Nguyễn Thống Trị (QA)')).toBe('NT');
    expect(getInitials('Phan Anh Nhi #500')).toBe('PN');
    expect(getInitials('Lê Thành Viên 01 (CTV QA)')).toBe('LV');
    expect(getInitials('Trần Quản Lý [Admin]')).toBe('TL');
    expect(getInitials('Admin')).toBe('AD');
    expect(getInitials('')).toBe('U');
    expect(getInitials(undefined)).toBe('U');
  });
});
