import { useState, useEffect, useCallback } from 'react';
import { catalogController } from '../controllers/catalogController';
import { notificationController } from '../controllers/notificationController';
import type { Bank, Specialization, DeviceCategory, NotificationItem } from '../models/entities';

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
