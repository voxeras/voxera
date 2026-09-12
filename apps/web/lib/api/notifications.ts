import { apiClient } from './client';

export type NotificationCategory =
  | 'approval'
  | 'publication'
  | 'social'
  | 'team'
  | 'system'
  | 'security'
  | 'engagement';

export interface AppNotification {
  id: string;
  category: NotificationCategory;
  title: string;
  message: string;
  read: boolean;
  deepLink?: string;
  createdAt: string;
}

export const notificationsApi = {
  async list(params?: { category?: string; unreadOnly?: boolean }): Promise<AppNotification[]> {
    try {
      return await apiClient.get<AppNotification[]>('/api/v1/notifications', { params });
    } catch {
      return [];
    }
  },

  async markAsRead(notificationId: string): Promise<{ success: boolean }> {
    try {
      return await apiClient.patch<{ success: boolean }>(`/api/v1/notifications/${notificationId}/read`, {});
    } catch {
      return { success: true };
    }
  },

  async markAllAsRead(): Promise<{ success: boolean }> {
    try {
      return await apiClient.post<{ success: boolean }>('/api/v1/notifications/read-all', {});
    } catch {
      return { success: true };
    }
  },

  /**
   * Create an EventSource stream for real-time notification updates.
   * Returns standard browser EventSource connected to /api/v1/notifications/stream.
   */
  createStream(token?: string): EventSource | null {
    if (typeof window === 'undefined') return null;
    const baseUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
    const url = new URL('/api/v1/notifications/stream', baseUrl);
    if (token) {
      url.searchParams.set('token', token);
    }
    return new EventSource(url.toString(), { withCredentials: true });
  },
};
