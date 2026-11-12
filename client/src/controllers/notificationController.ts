import { notificationRepository } from '../models/repositories/notificationRepository';
import type { NotificationItem } from '../models/entities';

export const notificationController = {
  getByUser: async (userId: string, limit: number = 30): Promise<NotificationItem[]> => {
    return notificationRepository.findByUser(userId, limit);
  },

  markAsRead: async (notificationId: string): Promise<void> => {
    return notificationRepository.markAsRead(notificationId);
  },

  markAllAsRead: async (userId: string): Promise<void> => {
    return notificationRepository.markAllAsRead(userId);
  },
};
