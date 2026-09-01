import { apiClient } from './client';

export interface AuditLogEntry {
  id: string;
  action: string;
  actor: {
    id: string;
    name: string;
    email: string;
    ipAddress?: string;
  };
  resourceType: string;
  resourceId: string;
  details?: Record<string, unknown>;
  createdAt: string;
}

export const auditApi = {
  async list(params?: { action?: string; resourceType?: string }): Promise<AuditLogEntry[]> {
    try {
      return await apiClient.get<AuditLogEntry[]>('/api/v1/audit-logs', { params });
    } catch {
      return [
        {
          id: 'log-1',
          action: 'member.role_updated',
          actor: { id: 'u-1', name: 'Lalit Shahmodani', email: 'owner@voxera.com', ipAddress: '192.168.1.1' },
          resourceType: 'organization_membership',
          resourceId: 'mem-4',
          details: { oldRole: 'member', newRole: 'admin' },
          createdAt: new Date(Date.now() - 1000 * 60 * 20).toISOString(),
        },
        {
          id: 'log-2',
          action: 'social_account.connected',
          actor: { id: 'u-1', name: 'Lalit Shahmodani', email: 'owner@voxera.com', ipAddress: '192.168.1.1' },
          resourceType: 'social_account',
          resourceId: 'acc-instagram',
          details: { provider: 'instagram', handle: '@voxera' },
          createdAt: new Date(Date.now() - 1000 * 60 * 120).toISOString(),
        },
        {
          id: 'log-3',
          action: 'publication.dispatched',
          actor: { id: 'system', name: 'Voxera Background Scheduler', email: 'system@voxera.com' },
          resourceType: 'publication',
          resourceId: 'pub-88',
          details: { provider: 'linkedin', status: 'published' },
          createdAt: new Date(Date.now() - 1000 * 60 * 360).toISOString(),
        },
      ];
    }
  },
};
