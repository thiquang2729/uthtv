import { describe, it, expect } from 'vitest';
import {
  mapUser,
  mapDevice,
  mapDeviceAssignment,
  mapJobAssignment,
  mapCampaign,
  mapJobDeliverable,
  mapJob,
  mapSalaryPeriod,
  mapPayoutRouting,
  mapMaintenanceLog,
  normalizeRole,
} from './index';

describe('models/mappers', () => {
  describe('normalizeRole', () => {
    it('normalizes SUPER_ADMIN correctly', () => {
      expect(normalizeRole('SUPER_ADMIN')).toBe('SUPER_ADMIN');
    });

    it('normalizes ADMIN correctly', () => {
      expect(normalizeRole('ADMIN')).toBe('ADMIN');
    });

    it('defaults unknown or employee roles to EMPLOYEE', () => {
      expect(normalizeRole('EMPLOYEE')).toBe('EMPLOYEE');
      expect(normalizeRole('UNKNOWN')).toBe('EMPLOYEE');
      expect(normalizeRole(null)).toBe('EMPLOYEE');
      expect(normalizeRole(undefined)).toBe('EMPLOYEE');
    });
  });

  describe('mapUser', () => {
    it('maps user fields properly with default fallbacks', () => {
      const u = mapUser({
        id: 'u1',
        name: 'Nguyen Van A',
        email: 'a@uth.edu.vn',
        role: 'EMPLOYEE',
        department: 'TECHNICAL',
        base_salary: 5000000,
        is_active: true,
      });

      expect(u.id).toBe('u1');
      expect(u.name).toBe('Nguyen Van A');
      expect(u.baseSalary).toBe(5000000);
      expect(u.isActive).toBe(true);
    });

    it('handles null and missing base_salary gracefully', () => {
      const u = mapUser({ id: 'u2', name: 'User 2' });
      expect(u.baseSalary).toBe(0);
      expect(u.isActive).toBe(true);
    });

    it('maps bank details correctly', () => {
      const u = mapUser({
        id: 'u3',
        bank_name: 'MBBank',
        bank_number: '123456789',
        bank_holder: 'USER THREE',
      });
      expect(u.bankName).toBe('MBBank');
      expect(u.bankNumber).toBe('123456789');
      expect(u.bankHolder).toBe('USER THREE');
    });
  });

  describe('mapDevice', () => {
    it('maps device with BORROWED status converted to IN_USE', () => {
      const d = mapDevice({
        id: 'd1',
        code: 'CAM-01',
        name: 'Sony FX3',
        status: 'BORROWED',
      });
      expect(d.status).toBe('IN_USE');
      expect(d.condition).toBe('IN_USE');
    });

    it('preserves AVAILABLE status for available device', () => {
      const d = mapDevice({
        id: 'd2',
        code: 'MIC-01',
        name: 'Rode Wireless Go',
        status: 'AVAILABLE',
      });
      expect(d.status).toBe('AVAILABLE');
    });
  });

  describe('mapDeviceAssignment', () => {
    it('maps device assignment fields and nested objects', () => {
      const da = mapDeviceAssignment({
        id: 'da1',
        device_id: 'd1',
        operator_id: 'u1',
        borrow_date: '2026-11-13',
        status: 'BORROWED',
      });
      expect(da.id).toBe('da1');
      expect(da.deviceId).toBe('d1');
      expect(da.operatorId).toBe('u1');
      expect(da.status).toBe('BORROWED');
    });
  });

  describe('mapJobAssignment', () => {
    it('maps assignment fields and defaults status to APPROVED if missing', () => {
      const ja = mapJobAssignment({
        id: 'ja1',
        job_id: 'j1',
        user_id: 'u1',
        role: 'CAM_OP',
        daily_pay: 300000,
      });
      expect(ja.id).toBe('ja1');
      expect(ja.dailyPay).toBe(300000);
      expect(ja.status).toBe('APPROVED');
    });
  });

  describe('mapCampaign', () => {
    it('maps campaign fields properly', () => {
      const c = mapCampaign({
        id: 'c1',
        name: 'Tuyen sinh 2026',
        start_date: '2026-11-01',
      });
      expect(c.id).toBe('c1');
      expect(c.name).toBe('Tuyen sinh 2026');
      expect(c.startDate).toBe('2026-11-01');
    });
  });

  describe('mapJobDeliverable', () => {
    it('maps deliverable with drive URL and editor', () => {
      const d = mapJobDeliverable({
        id: 'del1',
        job_id: 'j1',
        title: 'Video Highlight',
        drive_url: 'https://drive.google.com/test',
        status: 'RAW',
      });
      expect(d.id).toBe('del1');
      expect(d.driveUrl).toBe('https://drive.google.com/test');
      expect(d.status).toBe('RAW');
    });
  });

  describe('mapSalaryPeriod', () => {
    it('maps salary period with default DRAFT status', () => {
      const sp = mapSalaryPeriod({
        id: 'p1',
        month: 11,
        year: 2026,
        title: 'Ky 11/2026',
      });
      expect(sp.month).toBe(11);
      expect(sp.year).toBe(2026);
      expect(sp.status).toBe('DRAFT');
      expect(sp.isLocked).toBe(false);
    });
  });

  describe('mapPayoutRouting', () => {
    it('maps payout routing with parsed totalAmount', () => {
      const pr = mapPayoutRouting({
        id: 'pr1',
        period_id: 'p1',
        source_name: 'Tam chuyen',
        total_amount: '15000000',
        delegate_recipient: 'Thien Nhan',
      });
      expect(pr.totalAmount).toBe(15000000);
      expect(pr.isCompleted).toBe(false);
    });
  });

  describe('mapMaintenanceLog', () => {
    it('maps maintenance log with default IN_PROGRESS', () => {
      const ml = mapMaintenanceLog({
        id: 'm1',
        device_id: 'd1',
        issue_description: 'Hong chan de',
        repair_cost: 250000,
      });
      expect(ml.id).toBe('m1');
      expect(ml.status).toBe('IN_PROGRESS');
      expect(ml.repairCost).toBe(250000);
    });
  });

  describe('mapJob and BUG-03', () => {
    it('maps basic job fields and driveFolderUrl', () => {
      const job = mapJob({
        id: 'j1',
        date: '2026-11-13',
        title: 'Khai giang',
        drive_folder_url: 'https://drive.google.com/folder1',
        assignments: [],
        deliverables: [],
      });
      expect(job.title).toBe('Khai giang');
      expect(job.driveFolderUrl).toBe('https://drive.google.com/folder1');
      expect(job.isActive).toBe(true);
    });

    it('BUG-03: filters out inactive assignments where is_active is false', () => {
      const job = mapJob({
        id: 'j2',
        date: '2026-11-13',
        title: 'Workshop Media',
        assignments: [
          {
            id: 'a1',
            job_id: 'j2',
            user_id: 'u1',
            role: 'CAM_OP',
            daily_pay: 300000,
            status: 'APPROVED',
            is_active: true,
          },
          {
            id: 'a2',
            job_id: 'j2',
            user_id: 'u2',
            role: 'DIRECTOR',
            daily_pay: 500000,
            status: 'APPROVED',
            is_active: false,
          },
        ],
        deliverables: [
          {
            id: 'd1',
            job_id: 'j2',
            title: 'File raw',
            drive_url: 'https://drive.google.com/raw',
            is_active: true,
          },
          {
            id: 'd2',
            job_id: 'j2',
            title: 'Old file',
            drive_url: 'https://drive.google.com/old',
            is_active: false,
          },
        ],
      });

      expect(job.assignments).toHaveLength(1);
      expect(job.assignments[0].id).toBe('a1');
      expect(job.deliverables).toHaveLength(1);
      expect(job.deliverables[0].id).toBe('d1');
    });
    it('maps level and max_participants correctly', () => {
      const job = mapJob({
        id: 'j-lvl',
        date: '2026-11-14',
        title: 'Sự kiện lớn',
        level: 'LEVEL_1',
        max_participants: 5,
        assignments: [],
        deliverables: [],
      });
      expect(job.level).toBe('LEVEL_1');
      expect(job.maxParticipants).toBe(5);

      const jobDefault = mapJob({
        id: 'j-def',
        date: '2026-11-14',
        title: 'Job thường',
        assignments: [],
      });
      expect(jobDefault.level).toBe('OTHER');
      expect(jobDefault.maxParticipants).toBeNull();
    });

    it('does not auto-mark PUBLISHED or open-ended jobs as COMPLETED when 1 member is approved', () => {
      const publishedJob = mapJob({
        id: 'j-pub',
        date: '2026-11-15',
        title: 'Job dang mo',
        status: 'PUBLISHED',
        max_participants: 1,
        assignments: [
          { id: 'a1', job_id: 'j-pub', user_id: 'u1', role: 'TECHNICAL', daily_pay: 300000, status: 'APPROVED', is_active: true },
        ],
      });
      expect(publishedJob.status).toBe('ACTIVE');

      const unlimitedJob = mapJob({
        id: 'j-unlim',
        date: '2026-11-15',
        title: 'Job khong gioi han',
        status: 'DRAFT',
        max_participants: null,
        assignments: [
          { id: 'a2', job_id: 'j-unlim', user_id: 'u1', role: 'TECHNICAL', daily_pay: 300000, status: 'APPROVED', is_active: true },
        ],
      });
      expect(unlimitedJob.status).toBe('ACTIVE');

      const fullCompletedJob = mapJob({
        id: 'j-done',
        date: '2026-11-15',
        title: 'Job du nguoi va da duyet',
        status: 'DRAFT',
        max_participants: 1,
        assignments: [
          { id: 'a3', job_id: 'j-done', user_id: 'u1', role: 'TECHNICAL', daily_pay: 300000, status: 'APPROVED', is_active: true },
          { id: 'a4', job_id: 'j-done', user_id: 'u2', role: 'TECHNICAL', daily_pay: 300000, status: 'REJECTED', is_active: true },
        ],
      });
      expect(fullCompletedJob.status).toBe('COMPLETED');
    });
  });
});
