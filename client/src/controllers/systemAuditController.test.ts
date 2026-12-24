import { describe, expect, it } from 'vitest';
import {
  buildSecurityHealthChecks,
  classifyDbOperation,
  detectBusinessAnomalies,
  evaluateSessionAuditRows,
  parseRawAuditEvent,
} from './systemAuditController';

describe('systemAuditController', () => {
  it('phân loại chính xác thao tác INSERT / UPDATE / DELETE / OTHER', () => {
    expect(classifyDbOperation('CREATE_JOBS')).toBe('INSERT');
    expect(classifyDbOperation('UPDATE_USERS')).toBe('UPDATE');
    expect(classifyDbOperation('DELETE_DEVICES')).toBe('DELETE');
    expect(classifyDbOperation('CUSTOM_ACTION')).toBe('OTHER');
  });

  it('trích xuất diff field-level cho cả migration 005 và migration 002, đồng thời gắn cờ thao tác nhạy cảm', () => {
    const ev005 = parseRawAuditEvent(
      {
        id: 'ev-1',
        created_at: '2026-12-24T10:00:00Z',
        action: 'UPDATE_USERS',
        resource: 'users',
        resource_id: 'u-2',
        user_id: 'u-1',
        user_name: 'Admin A',
        details: JSON.stringify({
          role: { old: 'EMPLOYEE', new: 'ADMIN' },
          name: 'Nguyễn Văn B',
        }),
      },
      { name: 'Admin A', role: 'SUPER_ADMIN', department: 'ALL' }
    );

    expect(ev005.operation).toBe('UPDATE');
    expect(ev005.isSensitive).toBe(true);
    expect(ev005.diffs).toHaveLength(1);
    expect(ev005.diffs[0]).toMatchObject({
      field: 'role',
      oldValue: 'EMPLOYEE',
      newValue: 'ADMIN',
    });

    const ev002Delete = parseRawAuditEvent({
      id: 'ev-2',
      created_at: '2026-12-24T11:00:00Z',
      action: 'DELETE_JOBS',
      resource: 'jobs',
      details: JSON.stringify({ old: { title: 'Sự kiện X', department: 'CONTENT' } }),
    });

    expect(ev002Delete.operation).toBe('DELETE');
    expect(ev002Delete.isSensitive).toBe(true);
    expect(ev002Delete.diffs.some((d) => d.field === 'title' && d.newValue === '(Đã xóa)')).toBe(
      true
    );
  });

  it('đánh giá đúng phiên đăng nhập đang hoạt động, tài khoản bị khóa và thiếu thông tin hồ sơ', () => {
    const rows = evaluateSessionAuditRows(
      [
        {
          id: 'u1',
          name: 'Online User',
          email: 'a@uth.edu.vn',
          role: 'EMPLOYEE',
          department: 'CONTENT',
          is_active: true,
          phone: '0901234567',
          bank_name: 'VCB',
          bank_number: '123456',
          session_token: 'tok-1',
          session_expires_at: '2026-12-26T00:00:00Z',
        },
        {
          id: 'u2',
          name: 'Locked User',
          email: 'b@uth.edu.vn',
          role: 'EMPLOYEE',
          department: 'TECHNICAL',
          is_active: false,
          session_token: 'tok-2',
          session_expires_at: '2026-12-26T00:00:00Z',
        },
        {
          id: 'u3',
          name: 'Missing Bank',
          email: 'c@uth.edu.vn',
          role: 'EMPLOYEE',
          department: 'LOGISTICS',
          is_active: true,
          must_complete_onboarding: true,
          phone: '',
          bank_name: '',
          bank_number: '',
        },
      ],
      '2026-12-25T00:00:00Z'
    );

    expect(rows[0].isSessionActive).toBe(true);
    expect(rows[0].missingProfileFields).toEqual([]);
    expect(rows[1].isSessionActive).toBe(false);
    expect(rows[1].isActive).toBe(false);
    expect(rows[2].mustCompleteOnboarding).toBe(true);
    expect(rows[2].missingProfileFields).toEqual([
      'Số điện thoại',
      'Tên ngân hàng',
      'Số tài khoản',
    ]);
  });

  it('phát hiện đúng 3 nhóm bất thường nghiệp vụ', () => {
    const anomalies = detectBusinessAnomalies({
      todayStr: '2026-12-25',
      jobs: [
        {
          id: 'j1',
          title: 'Quay Gala',
          date: '2026-12-20',
          end_date: '2026-12-20',
          department: 'TECHNICAL',
          status: 'PUBLISHED',
          is_active: true,
        },
      ],
      jobAssignments: [
        {
          id: 'ja1',
          job_id: 'j1',
          user_id: 'u1',
          status: 'PENDING',
          is_active: true,
        },
        {
          id: 'ja2',
          job_id: 'j1',
          user_id: 'u2',
          status: 'APPROVED',
          check_in_proof_url: null,
          check_out_proof_url: 'https://example.com/out.jpg',
          is_super_admin_override: true,
          is_active: true,
        },
      ],
      deviceAssignments: [
        {
          id: 'da1',
          device_id: 'd1',
          operator_id: 'u1',
          job_id: 'j1',
          status: 'BORROWED',
          borrow_date: '2026-12-20T08:00:00Z',
          is_active: true,
        },
      ],
      usersById: new Map([
        ['u1', { name: 'NV 1', department: 'TECHNICAL' }],
        ['u2', { name: 'NV 2', department: 'TECHNICAL' }],
      ]),
      devicesById: new Map([['d1', { name: 'Sony FX3', code: 'CAM-01' }]]),
    });

    expect(anomalies.map((a) => a.category)).toEqual(
      expect.arrayContaining([
        'OVERDUE_DEVICE',
        'PAST_INCOMPLETE_JOB',
        'MISSING_PROOF_OR_OVERRIDE',
      ])
    );
  });

  it('tạo danh sách kiểm tra sức khỏe DB cho cả trạng thái có RPC 007 và fallback chưa có 007', () => {
    const fallbackChecks = buildSecurityHealthChecks({
      supabaseConnected: true,
      healthRpcAvailable: false,
      dbHealth: null,
      probe005PaysAvailable: true,
    });
    expect(fallbackChecks.find((c) => c.key === 'migration-005-probe')?.status).toBe('PASS');
    expect(fallbackChecks.find((c) => c.key === 'migration-007-missing')?.status).toBe('WARN');

    const fullChecks = buildSecurityHealthChecks({
      supabaseConnected: true,
      healthRpcAvailable: true,
      probe005PaysAvailable: true,
      dbHealth: {
        checked_at: '2026-12-25T00:00:00Z',
        tables_total: 18,
        tables_rls_enabled: 18,
        tables_without_rls: [],
        audited_tables: Array.from({ length: 18 }, (_, i) => `t_${i}`),
        migrations: {
          migration_005_rpc_pays: true,
          migration_005_safe_proof: true,
          migration_005_close_expired: true,
          migration_006_admin_feedback_policy: true,
          migration_007_audit_realtime: true,
        },
        audit_counts: {
          total: 100,
          last_24h: 10,
          last_7d: 40,
          inserts_7d: 15,
          updates_7d: 20,
          deletes_7d: 5,
        },
      },
    });
    expect(fullChecks.every((c) => c.status === 'PASS')).toBe(true);
  });
});
