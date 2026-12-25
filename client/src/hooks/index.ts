import { useState, useEffect, useCallback, useMemo } from 'react';
import { catalogController } from '../controllers/catalogController';
import { notificationController } from '../controllers/notificationController';
import {
  announcementController,
  ANNOUNCEMENTS_UPDATED_EVENT,
  isAnnouncementEligibleForPopup,
} from '../controllers/announcementController';
import type {
  Bank,
  Specialization,
  DeviceCategory,
  NotificationItem,
  SystemAnnouncement,
  User,
} from '../models/entities';

export const useCatalogs = () => {
  const [banks, setBanks] = useState<Bank[]>([]);
  const [specializations, setSpecializations] = useState<Specialization[]>([]);
  const [deviceCategories, setDeviceCategories] = useState<DeviceCategory[]>([]);
  const [loading, setLoading] = useState<boolean>(false);

  const loadCatalogs = useCallback(async () => {
    setLoading(true);
    try {
      const [b, s, c] = await Promise.all([
        catalogController.getBanks().catch(() => []),
        catalogController.getSpecializations().catch(() => []),
        catalogController.getDeviceCategories().catch(() => []),
      ]);
      setBanks(b);
      setSpecializations(s);
      setDeviceCategories(c);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCatalogs();
  }, [loadCatalogs]);

  return {
    banks,
    specializations,
    deviceCategories,
    loading,
    reload: loadCatalogs,
  };
};

const getLocalTodayStr = (): string => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const isExpiredJobNotification = (item: NotificationItem, todayStr: string): boolean => {
  const text = `${item.title || ''} ${item.content || ''}`;
  const isJobRelated =
    item.type === 'JOB_ASSIGNED' ||
    /lịch làm việc|phân công|job/i.test(text);
  if (!isJobRelated) return false;

  const dmyMatch = /(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(text);
  if (dmyMatch) {
    const day = dmyMatch[1].padStart(2, '0');
    const month = dmyMatch[2].padStart(2, '0');
    const year = dmyMatch[3];
    const jobDateStr = `${year}-${month}-${day}`;
    return jobDateStr < todayStr;
  }

  const ymdMatch = /(\d{4})-(\d{1,2})-(\d{1,2})/.exec(text);
  if (ymdMatch) {
    const year = ymdMatch[1];
    const month = ymdMatch[2].padStart(2, '0');
    const day = ymdMatch[3].padStart(2, '0');
    const jobDateStr = `${year}-${month}-${day}`;
    return jobDateStr < todayStr;
  }

  return false;
};

export const useNotifications = (userId?: string) => {
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState<boolean>(false);

  const loadNotifications = useCallback(async () => {
    if (!userId) return;
    setLoading(true);
    try {
      const list = await notificationController.getByUser(userId);
      const todayStr = getLocalTodayStr();
      const activeList: NotificationItem[] = [];

      for (const item of list) {
        if (isExpiredJobNotification(item, todayStr)) {
          if (!item.isRead) {
            notificationController.markAsRead(item.id).catch(() => {});
          }
          continue;
        }
        activeList.push(item);
      }

      setNotifications(activeList);
    } catch {

    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const markAsRead = useCallback(async (id: string) => {
    try {
      await notificationController.markAsRead(id);
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
    } catch {
      // Bỏ qua lỗi mạng tạm thời khi đánh dấu đã đọc
    }
  }, []);

  const markAllAsRead = useCallback(async () => {
    if (!userId) return;
    try {
      await notificationController.markAllAsRead(userId);
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    } catch {
      // Bỏ qua lỗi mạng tạm thời khi đánh dấu đã đọc tất cả
    }
  }, [userId]);

  return {
    notifications,
    unreadCount: notifications.filter((n) => !n.isRead).length,
    loading,
    reload: loadNotifications,
    markAsRead,
    markAllAsRead,
  };
};

export const useAnnouncements = (
  user?: Pick<User, 'id' | 'department' | 'isActive'> | null
) => {
  const [announcements, setAnnouncements] = useState<SystemAnnouncement[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [loadedUserId, setLoadedUserId] = useState<string | null>(null);

  const userId = user?.id;
  const userDepartment = user?.department;
  const userIsActive = user?.isActive;

  const loadAnnouncements = useCallback(async () => {
    if (!userId || userIsActive === false) {
      setAnnouncements([]);
      setLoadedUserId(userId || null);
      return;
    }
    setLoading(true);
    try {
      const list = await announcementController.getForUser({
        id: userId,
        department: userDepartment || '',
        isActive: true,
      });
      setAnnouncements(list);
    } catch {
      // An toàn bỏ qua nếu bảng chưa được migrate trên DB hoặc lỗi mạng tạm thời
    } finally {
      setLoading(false);
      setLoadedUserId(userId);
    }
  }, [userId, userDepartment, userIsActive]);

  useEffect(() => {
    void loadAnnouncements();
  }, [loadAnnouncements]);

  useEffect(() => {
    if (!userId) return;
    const handleUpdated = () => {
      void loadAnnouncements();
    };
    window.addEventListener(ANNOUNCEMENTS_UPDATED_EVENT, handleUpdated);
    return () => {
      window.removeEventListener(ANNOUNCEMENTS_UPDATED_EVENT, handleUpdated);
    };
  }, [userId, loadAnnouncements]);

  const markAsRead = useCallback(
    async (announcementId: string) => {
      if (!userId) return;
      setAnnouncements((prev) =>
        prev.map((a) => (a.id === announcementId ? { ...a, isRead: true } : a))
      );
      await announcementController.markAsRead(announcementId, userId);
    },
    [userId]
  );

  const markAllAsRead = useCallback(async () => {
    if (!userId) return;
    const unreadIds = announcements.filter((a) => !a.isRead).map((a) => a.id);
    if (unreadIds.length === 0) return;
    setAnnouncements((prev) => prev.map((a) => ({ ...a, isRead: true })));
    await announcementController.markManyAsRead(unreadIds, userId);
  }, [userId, announcements]);

  const popupAnnouncements = useMemo(() => {
    if (!userId || userIsActive === false) return [];
    const now = new Date();
    const targetUser = {
      department: userDepartment || '',
      isActive: true,
    };
    return announcements.filter((item) =>
      isAnnouncementEligibleForPopup(item, targetUser, now)
    );
  }, [announcements, userId, userDepartment, userIsActive]);

  return {
    announcements,
    popupAnnouncements,
    unreadCount: announcements.filter((a) => !a.isRead).length,
    loading,
    hasLoaded: !userId || loadedUserId === userId,
    reload: loadAnnouncements,
    markAsRead,
    markAllAsRead,
  };
};
