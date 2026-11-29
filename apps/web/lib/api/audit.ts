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
    // Errors propagate so the UI can show them instead of an empty or fake-success state.
    return apiClient.get<AuditLogEntry[]>('/api/v1/audit-logs', { params });
  },
};
