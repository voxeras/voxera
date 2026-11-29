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
    // Errors propagate so the UI can show them instead of an empty or fake-success state.
    return apiClient.get<AppNotification[]>('/api/v1/notifications', { params });
  },

  async markAsRead(notificationId: string): Promise<{ success: boolean }> {
    // Errors propagate so the UI can show them instead of an empty or fake-success state.
    return apiClient.patch<{ success: boolean }>(`/api/v1/notifications/${notificationId}/read`, {});
  },

  async markAllAsRead(): Promise<{ success: boolean }> {
    // Errors propagate so the UI can show them instead of an empty or fake-success state.
    return apiClient.post<{ success: boolean }>('/api/v1/notifications/read-all', {});
  },

  /**
   * Create an EventSource stream for real-time notification updates.
   * Returns standard browser EventSource connected to /api/v1/notifications/stream.
   */
  createStream(auth: { token: string; organizationId: string; workspaceId?: string | null }): EventSource | null {
    if (typeof window === 'undefined') return null;
    const baseUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
    const url = new URL('/api/v1/notifications/stream', baseUrl);
    // EventSource cannot send headers, so credentials and tenant context travel as query params.
    // The API redacts `token` from its request logs.
    url.searchParams.set('token', auth.token);
    url.searchParams.set('organizationId', auth.organizationId);
    if (auth.workspaceId) url.searchParams.set('workspaceId', auth.workspaceId);
    return new EventSource(url.toString(), { withCredentials: true });
  },

  /** Cheap authenticated call; lets the API client refresh an expired access token. */
  async ping(): Promise<void> {
    await apiClient.get('/api/v1/notifications/unread-count');
  },
};
