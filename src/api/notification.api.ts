import { apiClient } from './client.ts';
import type {
  Notification,
  NotificationFilterStatus,
  NotificationPage,
} from '../contracts/api.generated.ts';

export interface NotificationListParams {
  page?: number;
  pageSize?: number;
  status?: NotificationFilterStatus;
}

export const notificationApi = {
  /**
   * Fetch paginated notifications for the authenticated user (sorted createdAt desc by BE).
   * Calls GET /api/notifications.
   */
  async getNotifications(
    params?: NotificationListParams
  ): Promise<NotificationPage> {
    const res = await apiClient.get<NotificationPage>('/api/notifications', {
      params,
    });
    return res.data;
  },

  /**
   * Fetch unread notification count using pageSize=1 and reading total from NotificationPage.
   * Calls GET /api/notifications?status=UNREAD&pageSize=1.
   */
  async getUnreadCount(): Promise<number> {
    const res = await apiClient.get<NotificationPage>('/api/notifications', {
      params: {
        status: 'UNREAD',
        pageSize: 1,
      },
    });
    return typeof res.data?.total === 'number' ? res.data.total : 0;
  },

  /**
   * Mark a notification as read (idempotent on BE).
   * Calls PATCH /api/notifications/{id}/read.
   */
  async markNotificationRead(id: string): Promise<Notification> {
    const res = await apiClient.patch<Notification>(
      `/api/notifications/${id}/read`
    );
    return res.data;
  },

  /**
   * Mark all unread notifications of the authenticated user as read.
   * Calls PATCH /api/notifications/read-all.
   */
  async markAllNotificationsRead(): Promise<{ updatedCount: number }> {
    const res = await apiClient.patch<{ updatedCount: number }>(
      '/api/notifications/read-all'
    );
    return res.data;
  },

  /**
   * Delete a single notification owned by the authenticated user.
   * Calls DELETE /api/notifications/{id}.
   */
  async deleteNotification(id: string): Promise<{ deleted: boolean }> {
    const res = await apiClient.delete<{ deleted: boolean }>(
      `/api/notifications/${id}`
    );
    return res.data;
  },

  /**
   * Delete all notifications owned by the authenticated user.
   * Calls DELETE /api/notifications.
   */
  async deleteAllNotifications(): Promise<{ deletedCount: number }> {
    const res = await apiClient.delete<{ deletedCount: number }>(
      '/api/notifications'
    );
    return res.data;
  },
};

