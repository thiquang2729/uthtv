import { describe, expect, it } from 'vitest';
import {
  formatAnnouncementTargetLabel,
  getAnnouncementStatus,
  isAnnouncementEligibleForPopup,
  isAnnouncementVisibleInBell,
  isUserTargetedByAnnouncement,
} from './announcementController';
import type { SystemAnnouncement } from '../models/entities';

const baseAnnouncement: SystemAnnouncement = {
  id: 'ann-1',
  title: 'Lịch họp toàn đội',
  content: 'Tập trung lúc 18h00.',
  category: 'GENERAL',
  appVersion: null,
  targetScope: 'ALL',
  targetDepartments: [],
  publishAt: '2026-12-20T08:00:00.000Z',
  expiresAt: '2026-12-30T18:00:00.000Z',
  isActive: true,
  createdAt: '2026-12-20T07:00:00.000Z',
  updatedAt: '2026-12-20T07:00:00.000Z',
  isRead: false,
};

describe('announcementController helpers', () => {
  it('computes ACTIVE, SCHEDULED, EXPIRED, and INACTIVE statuses accurately', () => {
    const now = new Date('2026-12-25T10:00:00.000Z');

    expect(getAnnouncementStatus(baseAnnouncement, now)).toBe('ACTIVE');
    expect(
      getAnnouncementStatus({ ...baseAnnouncement, isActive: false }, now)
    ).toBe('INACTIVE');
    expect(
      getAnnouncementStatus(
        { ...baseAnnouncement, publishAt: '2026-12-26T08:00:00.000Z' },
        now
      )
    ).toBe('SCHEDULED');
    expect(
      getAnnouncementStatus(
        { ...baseAnnouncement, expiresAt: '2026-12-24T08:00:00.000Z' },
        now
      )
    ).toBe('EXPIRED');
  });

  it('matches target scope ALL and multi-department users accurately', () => {
    const techUser = { department: 'TECHNICAL', isActive: true };
    const multiUser = { department: 'CONTENT,LOGISTICS', isActive: true };
    const lockedUser = { department: 'TECHNICAL', isActive: false };

    expect(isUserTargetedByAnnouncement(techUser, baseAnnouncement)).toBe(true);
    expect(isUserTargetedByAnnouncement(lockedUser, baseAnnouncement)).toBe(false);

    const deptOnly: SystemAnnouncement = {
      ...baseAnnouncement,
      targetScope: 'DEPARTMENTS',
      targetDepartments: ['CONTENT'],
    };
    expect(isUserTargetedByAnnouncement(techUser, deptOnly)).toBe(false);
    expect(isUserTargetedByAnnouncement(multiUser, deptOnly)).toBe(true);
  });

  it('keeps expired announcements in bell history but stops auto-popup after expiry or read', () => {
    const now = new Date('2026-12-25T10:00:00.000Z');
    const user = { department: 'TECHNICAL', isActive: true };

    expect(isAnnouncementVisibleInBell(baseAnnouncement, user, now)).toBe(true);
    expect(isAnnouncementEligibleForPopup(baseAnnouncement, user, now)).toBe(true);

    // Đã đọc -> vẫn hiện ở chuông, không bật popup nữa
    const readItem = { ...baseAnnouncement, isRead: true };
    expect(isAnnouncementVisibleInBell(readItem, user, now)).toBe(true);
    expect(isAnnouncementEligibleForPopup(readItem, user, now)).toBe(false);

    // Hết hạn -> vẫn hiện lịch sử ở chuông, không tự bật popup
    const expiredItem = { ...baseAnnouncement, expiresAt: '2026-12-24T08:00:00.000Z' };
    expect(isAnnouncementVisibleInBell(expiredItem, user, now)).toBe(true);
    expect(isAnnouncementEligibleForPopup(expiredItem, user, now)).toBe(false);

    // Chưa đến giờ hẹn -> ẩn cả ở chuông lẫn popup
    const scheduledItem = { ...baseAnnouncement, publishAt: '2026-12-26T08:00:00.000Z' };
    expect(isAnnouncementVisibleInBell(scheduledItem, user, now)).toBe(false);
    expect(isAnnouncementEligibleForPopup(scheduledItem, user, now)).toBe(false);
  });

  it('formats target audience labels cleanly', () => {
    expect(formatAnnouncementTargetLabel('ALL', [])).toBe('Tất cả thành viên');
    expect(
      formatAnnouncementTargetLabel('DEPARTMENTS', ['TECHNICAL', 'LOGISTICS'])
    ).toBe('Kỹ Thuật, Hậu Cần');
  });
});
