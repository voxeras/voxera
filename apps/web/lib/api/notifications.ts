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
      return [
        {
          id: 'notif-1',
          category: 'approval',
          title: 'Approval Required',
          message: 'Alex Johnson requested review for "Summer Campaign Reel #2".',
          read: false,
          deepLink: '/app/approvals',
          createdAt: new Date(Date.now() - 1000 * 60 * 10).toISOString(),
        },
        {
          id: 'notif-2',
          category: 'publication',
          title: 'Publication Succeeded',
          message: 'Post "Product Feature Deepdive" published to 3 channels.',
          read: false,
          deepLink: '/app/publishing',
          createdAt: new Date(Date.now() - 1000 * 60 * 45).toISOString(),
        },
        {
          id: 'notif-3',
          category: 'engagement',
          title: 'New High Priority DM',
          message: 'Sarah Connor sent a message on Instagram HQ.',
          read: true,
          deepLink: '/app/inbox/conv-1',
          createdAt: new Date(Date.now() - 1000 * 60 * 120).toISOString(),
        },
        {
          id: 'notif-4',
          category: 'security',
          title: 'New Device Session',
          message: 'Signed in from Chrome on macOS in San Francisco, CA.',
          read: true,
          deepLink: '/app/settings/security',
          createdAt: new Date(Date.now() - 1000 * 60 * 360).toISOString(),
        },
      ];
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
