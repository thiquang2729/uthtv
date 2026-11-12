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

export const useNotifications = (userId?: string) => {
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState<boolean>(false);

  const loadNotifications = useCallback(async () => {
    if (!userId) return;
    setLoading(true);
    try {
      const list = await notificationController.getByUser(userId);
      setNotifications(list);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const markAsRead = useCallback(async (id: string) => {
    await notificationController.markAsRead(id);
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
  }, []);

  const markAllAsRead = useCallback(async () => {
    if (!userId) return;
    await notificationController.markAllAsRead(userId);
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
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
