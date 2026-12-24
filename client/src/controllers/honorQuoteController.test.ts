import { describe, expect, it } from 'vitest';
import {
  computeMonthlyTopHonors,
  HONOR_SPEC_ORDER,
  isHonorAssignmentCompleted,
  resolveAssignmentHonorSpec,
} from './honorQuoteController';
import type { Job, User } from '../models/entities';

const makeUser = (id: string, name: string, department: string): User => ({
  id,
  name,
  email: `${id}@uth.edu.vn`,
  role: 'EMPLOYEE',
  department,
  baseSalary: 0,
  active: true,
  isActive: true,
});

describe('honorQuoteController - Top 1 của 3 ban', () => {
  it('giữ đúng thứ tự 3 ban: Kỹ Thuật — Biên Tập — Hậu Cần', () => {
    expect(HONOR_SPEC_ORDER).toEqual(['TECHNICAL', 'CONTENT', 'LOGISTICS']);
  });

  it('ưu tiên phân ban theo job.department cụ thể, fallback sang role / roleTitle / user.department khi Job là ALL', () => {
    expect(
      resolveAssignmentHonorSpec({
        jobDepartment: 'CONTENT',
        role: 'TECHNICAL',
      })
    ).toBe('CONTENT');

    expect(
      resolveAssignmentHonorSpec({
        jobDepartment: 'LOGISTICS',
        role: 'OTHER_ROLE',
      })
    ).toBe('LOGISTICS');

    expect(
      resolveAssignmentHonorSpec({
        jobDepartment: 'ALL',
        role: 'MC',
      })
    ).toBe('CONTENT');

    expect(
      resolveAssignmentHonorSpec({
        jobDepartment: 'ALL',
        role: 'CUSTOM',
        roleTitle: 'Hậu cần sự kiện',
      })
    ).toBe('LOGISTICS');

    expect(
      resolveAssignmentHonorSpec({
        jobDepartment: 'ALL',
        role: '',
        userDepartment: 'CONTENT,TECHNICAL',
      })
    ).toBe('CONTENT');
  });

  it('tính là Job đã hoàn thành khi APPROVED, có completedAt, hoặc job.status = COMPLETED (trừ REJECTED)', () => {
    expect(isHonorAssignmentCompleted({ status: 'APPROVED' })).toBe(true);
    expect(
      isHonorAssignmentCompleted({ status: 'PENDING', completedAt: '2026-11-15T10:00:00Z' })
    ).toBe(true);
    expect(isHonorAssignmentCompleted({ status: 'PENDING' }, 'COMPLETED')).toBe(true);
    expect(isHonorAssignmentCompleted({ status: 'REJECTED' }, 'COMPLETED')).toBe(false);
    expect(isHonorAssignmentCompleted({ status: 'PENDING' }, 'PUBLISHED')).toBe(false);
  });

  it('xếp hạng đúng Quán quân Top 1 cho cả 3 ban độc lập', () => {
    const users = [
      makeUser('u-tech-1', 'Trần Phước Anh', 'TECHNICAL'),
      makeUser('u-content-1', 'Lê Minh Anh', 'CONTENT'),
      makeUser('u-log-1', 'Nguyễn Hậu Cần', 'LOGISTICS'),
    ];

    const jobs: Job[] = [
      {
        id: 'j-tech',
        date: '2026-11-10',
        title: 'Quay Gala',
        department: 'TECHNICAL',
        status: 'PUBLISHED',
        isActive: true,
        assignments: [
          {
            id: 'a1',
            jobId: 'j-tech',
            userId: 'u-tech-1',
            role: 'TECHNICAL',
            dailyPay: 300000,
            status: 'APPROVED',
          },
        ],
        deviceAssignments: [],
      },
      {
        id: 'j-content',
        date: '2026-11-12',
        title: 'Viết kịch bản & MC',
        department: 'CONTENT',
        status: 'COMPLETED',
        isActive: true,
        assignments: [
          {
            id: 'a2',
            jobId: 'j-content',
            userId: 'u-content-1',
            role: 'CUSTOM_ROLE',
            dailyPay: 250000,
            status: 'PENDING',
          },
        ],
        deviceAssignments: [],
      },
      {
        id: 'j-log',
        date: '2026-11-18',
        title: 'Điều phối đạo cụ',
        department: 'LOGISTICS',
        status: 'PUBLISHED',
        isActive: true,
        assignments: [
          {
            id: 'a3',
            jobId: 'j-log',
            userId: 'u-log-1',
            role: 'LOGISTICS',
            dailyPay: 200000,
            status: 'PENDING',
            completedAt: '2026-11-18T18:00:00Z',
          },
        ],
        deviceAssignments: [],
      },
    ];

    const honors = computeMonthlyTopHonors({ jobs, users });
    expect(honors.map((h) => h.specCode)).toEqual(['TECHNICAL', 'CONTENT', 'LOGISTICS']);
    expect(honors.map((h) => h.userId)).toEqual(['u-tech-1', 'u-content-1', 'u-log-1']);
    expect(honors.every((h) => h.completedJobs === 1 && h.completionRate === 100)).toBe(true);
  });
});
