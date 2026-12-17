import { api } from './api';

export interface NotificationItem {
  id: string;
  category: 'intern' | 'project';
  type: string;
  severity: 'info' | 'warning' | 'critical' | 'success';
  title: string;
  message: string;
  entityType: 'Intern' | 'Project';
  entityId: string;
  triggerDateIST: string;
  isRead: boolean;
  readAt: string | null;
  createdAt: string;
}

export const notificationService = {
  async list(params?: { page?: number; limit?: number; category?: string; unreadOnly?: boolean }) {
    const { data } = await api.get<{
      success: boolean;
      data: { notifications: NotificationItem[]; unreadCount: number };
      meta: { page: number; limit: number; total: number; totalPages: number };
    }>('/notifications', {
      params: {
        ...params,
        unreadOnly: params?.unreadOnly ? 'true' : undefined,
      },
    });
    return {
      notifications: data.data.notifications,
      unreadCount: data.data.unreadCount,
      meta: data.meta,
    };
  },

  async syncNow() {
    const { data } = await api.post<{
      success: boolean;
      data: { scannedAtIST: string; generatedCount: number };
    }>('/notifications/sync');
    return data.data;
  },

  async markRead(id: string) {
    await api.patch(`/notifications/${id}/read`);
  },

  async markAllRead() {
    await api.patch('/notifications/read-all');
  },
};
