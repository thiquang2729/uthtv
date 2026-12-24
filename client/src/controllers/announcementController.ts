import { AppError, normalizeErrorMessage } from '../core/errors';
import { canManageAnnouncements, canManageAppUpdates } from '../core/permissions';
import { announcementRepository } from '../models/repositories/announcementRepository';
import { parseUserDepartments } from './userController';
import type {
  AnnouncementCategory,
  AnnouncementStatus,
  AnnouncementTargetScope,
  SystemAnnouncement,
  User,
} from '../models/entities';

export const ANNOUNCEMENT_DEPARTMENT_OPTIONS = [
  { code: 'TECHNICAL', label: 'Ban Kỹ Thuật', shortLabel: 'Kỹ Thuật' },
  { code: 'CONTENT', label: 'Ban Biên Tập', shortLabel: 'Biên Tập' },
  { code: 'LOGISTICS', label: 'Ban Hậu Cần', shortLabel: 'Hậu Cần' },
] as const;

export const ANNOUNCEMENT_CATEGORY_META: Record<
  AnnouncementCategory,
  { label: string; shortLabel: string; description: string }
> = {
  GENERAL: {
    label: 'Thông Báo Nội Bộ',
    shortLabel: 'Thông báo',
    description: 'Thông báo điều hành, lịch họp, quy định gửi tới các ban hoặc toàn bộ hệ thống',
  },
  APP_UPDATE: {
    label: 'Cập Nhật Mới Ứng Dụng',
    shortLabel: 'Cập nhật mới',
    description: 'Thông báo tính năng mới, cải tiến hoặc bản vá phiên bản ứng dụng (chỉ Super Admin)',
  },
};

export const ANNOUNCEMENTS_UPDATED_EVENT = 'uth-announcements-updated';

export function emitAnnouncementsUpdated(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(ANNOUNCEMENTS_UPDATED_EVENT));
  }
}

export function getAnnouncementStatus(
  announcement: Pick<SystemAnnouncement, 'isActive' | 'publishAt' | 'expiresAt'>,
  now: Date = new Date()
): AnnouncementStatus {
  if (!announcement.isActive) return 'INACTIVE';
  const nowMs = now.getTime();
  const publishMs = new Date(announcement.publishAt).getTime();
  if (!Number.isNaN(publishMs) && publishMs > nowMs) {
    return 'SCHEDULED';
  }
  if (announcement.expiresAt) {
    const expiresMs = new Date(announcement.expiresAt).getTime();
    if (!Number.isNaN(expiresMs) && expiresMs <= nowMs) {
      return 'EXPIRED';
    }
  }
  return 'ACTIVE';
}

export function isUserTargetedByAnnouncement(
  user: Pick<User, 'department' | 'isActive'> | null | undefined,
  announcement: Pick<SystemAnnouncement, 'targetScope' | 'targetDepartments'>
): boolean {
  if (!user || user.isActive === false) return false;
  if (announcement.targetScope === 'ALL') return true;

  const targets = (announcement.targetDepartments || [])
    .map((d) => String(d).trim().toUpperCase())
    .filter(Boolean);
  if (targets.length === 0) return false;

  const userDepts = parseUserDepartments(user.department);
  return userDepts.some((dept) => targets.includes(dept));
}

/**
 * Thông báo hiển thị trong cái chuông:
 * - Đang bật (isActive = true)
 * - Đã đến giờ phát hành (publishAt <= now)
 * - Đúng đối tượng nhận (Tất cả hoặc trùng ít nhất 1 Ban)
 * - Kể cả khi đã qua expiresAt vẫn giữ lại trong cái chuông để xem lại lịch sử.
 */
export function isAnnouncementVisibleInBell(
  announcement: SystemAnnouncement,
  user: Pick<User, 'department' | 'isActive'> | null | undefined,
  now: Date = new Date()
): boolean {
  if (!announcement.isActive) return false;
  const publishMs = new Date(announcement.publishAt).getTime();
  if (Number.isNaN(publishMs) || publishMs > now.getTime()) return false;
  return isUserTargetedByAnnouncement(user, announcement);
}

/**
 * Thông báo đủ điều kiện tự bật popup khi đăng nhập:
 * - Đang hiển thị trong chuông
 * - Chưa đọc (isRead !== true)
 * - Chưa hết hạn (expiresAt == null hoặc expiresAt > now)
 */
export function isAnnouncementEligibleForPopup(
  announcement: SystemAnnouncement,
  user: Pick<User, 'department' | 'isActive'> | null | undefined,
  now: Date = new Date()
): boolean {
  if (!isAnnouncementVisibleInBell(announcement, user, now)) return false;
  if (announcement.isRead) return false;
  if (announcement.expiresAt) {
    const expiresMs = new Date(announcement.expiresAt).getTime();
    if (!Number.isNaN(expiresMs) && expiresMs <= now.getTime()) {
      return false;
    }
  }
  return true;
}

export function formatAnnouncementTargetLabel(
  targetScope: AnnouncementTargetScope,
  targetDepartments: string[]
): string {
  if (targetScope === 'ALL') return 'Tất cả thành viên';
  const labels = (targetDepartments || []).map((code) => {
    const found = ANNOUNCEMENT_DEPARTMENT_OPTIONS.find(
      (d) => d.code === String(code).trim().toUpperCase()
    );
    return found ? found.shortLabel : code;
  });
  return labels.length > 0 ? labels.join(', ') : 'Chưa chọn ban';
}

export interface SaveAnnouncementInput {
  title: string;
  content: string;
  category: AnnouncementCategory;
  appVersion?: string | null;
  targetScope: AnnouncementTargetScope;
  targetDepartments?: string[];
  publishAt?: string | null;
  expiresAt?: string | null;
  isActive?: boolean;
}

function validateAndBuildWritePayload(
  input: SaveAnnouncementInput,
  actor: Pick<User, 'id' | 'name' | 'role'>
) {
  if (!canManageAnnouncements(actor.role)) {
    throw new AppError('Chỉ Ban Quản Lý (Admin) hoặc Thống Trị (Super Admin) mới có quyền quản lý thông báo!', 'FORBIDDEN', 403);
  }

  const category: AnnouncementCategory =
    input.category === 'APP_UPDATE' ? 'APP_UPDATE' : 'GENERAL';

  if (category === 'APP_UPDATE' && !canManageAppUpdates(actor.role)) {
    throw new AppError('Chỉ Thống Trị (Super Admin) mới có quyền tạo hoặc chỉnh sửa thông báo cập nhật ứng dụng!', 'FORBIDDEN', 403);
  }

  const title = (input.title || '').trim();
  const content = (input.content || '').trim();
  const appVersion = category === 'APP_UPDATE' ? (input.appVersion || '').trim() || null : null;

  if (!title) {
    throw new AppError('Vui lòng nhập tiêu đề thông báo!');
  }
  if (!content) {
    throw new AppError('Vui lòng nhập nội dung thông báo!');
  }
  if (category === 'APP_UPDATE' && !appVersion) {
    throw new AppError('Vui lòng nhập số phiên bản cập nhật (VD: v1.2.0)!');
  }

  const targetScope: AnnouncementTargetScope =
    input.targetScope === 'DEPARTMENTS' ? 'DEPARTMENTS' : 'ALL';
  const targetDepartments =
    targetScope === 'DEPARTMENTS'
      ? Array.from(
          new Set(
            (input.targetDepartments || [])
              .map((d) => String(d).trim().toUpperCase())
              .filter(Boolean)
          )
        )
      : [];

  if (targetScope === 'DEPARTMENTS' && targetDepartments.length === 0) {
    throw new AppError('Vui lòng chọn ít nhất một Ban nhận thông báo!');
  }

  const publishDate = input.publishAt ? new Date(input.publishAt) : new Date();
  if (Number.isNaN(publishDate.getTime())) {
    throw new AppError('Ngày giờ bắt đầu hiển thị không hợp lệ!');
  }

  let expiresIso: string | null = null;
  if (input.expiresAt && String(input.expiresAt).trim()) {
    const expiresDate = new Date(input.expiresAt);
    if (Number.isNaN(expiresDate.getTime())) {
      throw new AppError('Ngày giờ kết thúc không hợp lệ!');
    }
    if (expiresDate.getTime() <= publishDate.getTime()) {
      throw new AppError('Ngày giờ kết thúc phải sau ngày giờ bắt đầu hiển thị!');
    }
    expiresIso = expiresDate.toISOString();
  }

  return {
    title,
    content,
    category,
    app_version: appVersion,
    target_scope: targetScope,
    target_departments: targetDepartments,
    publish_at: publishDate.toISOString(),
    expires_at: expiresIso,
    is_active: input.isActive !== false,
  };
}

function getLocalReadStorageKey(userId: string): string {
  return `uth_announcement_reads_v1_${userId}`;
}

export function getLocalReadAnnouncementIds(userId: string): Set<string> {
  try {
    const raw = localStorage.getItem(getLocalReadStorageKey(userId));
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return new Set(Array.isArray(parsed) ? parsed.map(String) : []);
  } catch {
    return new Set();
  }
}

export function addLocalReadAnnouncementIds(userId: string, ids: string[]): void {
  try {
    const current = getLocalReadAnnouncementIds(userId);
    for (const id of ids) {
      if (id) current.add(String(id));
    }
    localStorage.setItem(getLocalReadStorageKey(userId), JSON.stringify(Array.from(current)));
  } catch {
    // Bỏ qua nếu trình duyệt chặn localStorage
  }
}

export const announcementController = {
  getAllForAdmin: async (): Promise<SystemAnnouncement[]> => {
    try {
      return await announcementRepository.findAllForAdmin();
    } catch (error) {
      throw new AppError(normalizeErrorMessage(error, 'Không thể tải danh sách thông báo!'));
    }
  },

  getForUser: async (user: Pick<User, 'id' | 'department' | 'isActive'>): Promise<SystemAnnouncement[]> => {
    try {
      const items = await announcementRepository.findPublishedForUser(user.id);
      const localReads = getLocalReadAnnouncementIds(user.id);
      const now = new Date();

      return items
        .filter((item) => isAnnouncementVisibleInBell(item, user, now))
        .map((item) => ({
          ...item,
          isRead: Boolean(item.isRead || localReads.has(item.id)),
        }));
    } catch (error) {
      throw new AppError(normalizeErrorMessage(error, 'Không thể tải thông báo hệ thống!'));
    }
  },

  createAnnouncement: async (
    input: SaveAnnouncementInput,
    actor: Pick<User, 'id' | 'name' | 'role'>
  ): Promise<SystemAnnouncement> => {
    const payload = validateAndBuildWritePayload(input, actor);
    try {
      const created = await announcementRepository.create({
        ...payload,
        created_by: actor.id,
        created_by_name: actor.name,
      });
      emitAnnouncementsUpdated();
      return created;
    } catch (error) {
      throw new AppError(normalizeErrorMessage(error, 'Không thể tạo thông báo mới!'));
    }
  },

  updateAnnouncement: async (
    id: string,
    existing: Pick<SystemAnnouncement, 'category'>,
    input: SaveAnnouncementInput,
    actor: Pick<User, 'id' | 'name' | 'role'>
  ): Promise<SystemAnnouncement> => {
    if (existing.category === 'APP_UPDATE' && !canManageAppUpdates(actor.role)) {
      throw new AppError('Chỉ Thống Trị (Super Admin) mới có quyền chỉnh sửa thông báo cập nhật ứng dụng!', 'FORBIDDEN', 403);
    }
    const payload = validateAndBuildWritePayload(input, actor);
    try {
      const updated = await announcementRepository.update(id, payload);
      emitAnnouncementsUpdated();
      return updated;
    } catch (error) {
      throw new AppError(normalizeErrorMessage(error, 'Không thể cập nhật thông báo!'));
    }
  },

  toggleActive: async (
    item: Pick<SystemAnnouncement, 'id' | 'category' | 'isActive'>,
    actor: Pick<User, 'role'>
  ): Promise<SystemAnnouncement> => {
    if (!canManageAnnouncements(actor.role)) {
      throw new AppError('Bạn không có quyền thay đổi trạng thái thông báo!', 'FORBIDDEN', 403);
    }
    if (item.category === 'APP_UPDATE' && !canManageAppUpdates(actor.role)) {
      throw new AppError('Chỉ Thống Trị (Super Admin) mới có quyền bật/tắt thông báo cập nhật ứng dụng!', 'FORBIDDEN', 403);
    }
    try {
      const updated = await announcementRepository.update(item.id, {
        is_active: !item.isActive,
      });
      emitAnnouncementsUpdated();
      return updated;
    } catch (error) {
      throw new AppError(normalizeErrorMessage(error, 'Không thể thay đổi trạng thái thông báo!'));
    }
  },

  deleteAnnouncement: async (
    item: Pick<SystemAnnouncement, 'id' | 'category'>,
    actor: Pick<User, 'role'>
  ): Promise<void> => {
    if (!canManageAnnouncements(actor.role)) {
      throw new AppError('Bạn không có quyền xóa thông báo!', 'FORBIDDEN', 403);
    }
    if (item.category === 'APP_UPDATE' && !canManageAppUpdates(actor.role)) {
      throw new AppError('Chỉ Thống Trị (Super Admin) mới có quyền xóa thông báo cập nhật ứng dụng!', 'FORBIDDEN', 403);
    }
    try {
      await announcementRepository.remove(item.id);
      emitAnnouncementsUpdated();
    } catch (error) {
      throw new AppError(normalizeErrorMessage(error, 'Không thể xóa thông báo!'));
    }
  },

  markAsRead: async (announcementId: string, userId: string): Promise<void> => {
    addLocalReadAnnouncementIds(userId, [announcementId]);
    try {
      await announcementRepository.markAsRead(announcementId, userId);
    } catch {
      // Đã lưu dự phòng localStorage để không bật popup lặp lại nếu mất mạng tạm thời
    }
    emitAnnouncementsUpdated();
  },

  markManyAsRead: async (announcementIds: string[], userId: string): Promise<void> => {
    if (announcementIds.length === 0) return;
    addLocalReadAnnouncementIds(userId, announcementIds);
    try {
      await announcementRepository.markManyAsRead(announcementIds, userId);
    } catch {
      // Đã lưu dự phòng localStorage
    }
    emitAnnouncementsUpdated();
  },
};
