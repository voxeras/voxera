import { apiClient } from './client';

export interface PrivacyExport {
  exportId: string;
  status: 'requested' | 'processing' | 'completed' | 'failed' | 'expired';
  downloadUrl?: string;
  expiresAt?: string;
  requestedAt?: string;
}

export interface PendingDeletion {
  requestId: string;
  status: string;
  gracePeriodEndsAt: string;
}

export const privacyApi = {
  requestExport: () => apiClient.post<PrivacyExport>('/api/v1/privacy/export', {}),
  getExport: (exportId: string) => apiClient.get<PrivacyExport>(`/api/v1/privacy/exports/${exportId}`),
  getPendingDeletion: () => apiClient.get<PendingDeletion | null>('/api/v1/privacy/delete-request'),
  requestDeletion: (reason?: string) => apiClient.post<PendingDeletion>('/api/v1/privacy/delete-request', reason ? { reason } : {}),
  cancelDeletion: (requestId: string) => apiClient.post(`/api/v1/privacy/delete-request/${requestId}/cancel`, {}),
};
