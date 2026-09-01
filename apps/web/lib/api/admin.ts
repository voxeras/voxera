import { apiClient } from './client';

export interface AdminHealthReport {
  status: 'healthy' | 'degraded' | 'unhealthy';
  service: string;
  version: string;
  uptimeSeconds: number;
  timestamp: string;
  dependencies: Record<string, { status: string; latencyMs: number; message?: string }>;
}

export interface AdminMetricsSummary {
  timestamp: string;
  queues: {
    totalQueued: number;
    totalActive: number;
    totalFailed: number;
    queueBreakdown: Array<{
      name: string;
      waiting: number;
      active: number;
      completed: number;
      failed: number;
      delayed: number;
      isPaused: boolean;
    }>;
  };
  circuits: Array<{
    name: string;
    state: 'CLOSED' | 'OPEN' | 'HALF_OPEN';
    recentFailures: number;
    lastStateChange: string;
  }>;
  system: {
    uptimeSeconds: number;
    memoryHeapUsedMb: number;
    memoryRssMb: number;
  };
}

export interface AdminDlqJob {
  id: string;
  queue: string;
  name: string;
  failedReason?: string;
  stackTrace?: string[];
  attemptsMade: number;
  data: Record<string, unknown>;
  timestamp: number;
  failedAt?: number;
}

export interface AdminFeatureFlag {
  _id: string;
  key: string;
  name: string;
  description?: string;
  enabled: boolean;
  scope: 'global' | 'organization' | 'workspace' | 'user';
  scopeId?: string;
  rolloutPercentage: number;
  createdAt: string;
  updatedAt: string;
}

export interface AdminSystemInfo {
  service: string;
  version: string;
  environment: string;
  nodeVersion: string;
  platform: string;
  arch: string;
  pid: number;
  uptimeSeconds: number;
  memory: {
    heapUsedMb: number;
    heapTotalMb: number;
    rssMb: number;
    externalMb: number;
  };
  cpu: {
    userTimeMs: number;
    systemTimeMs: number;
  };
  connections: {
    mongoReadyState: number;
    redisStatus: string;
  };
}

export const adminApi = {
  async getHealth(): Promise<AdminHealthReport> {
    return apiClient.get<AdminHealthReport>('/api/v1/admin/health');
  },

  async getMetricsSummary(): Promise<AdminMetricsSummary> {
    return apiClient.get<AdminMetricsSummary>('/api/v1/admin/metrics-summary');
  },

  async getQueues() {
    return apiClient.get<Array<{
      name: string;
      waiting: number;
      active: number;
      completed: number;
      failed: number;
      delayed: number;
      isPaused: boolean;
    }>>('/api/v1/admin/queues');
  },

  async getSystemInfo(): Promise<AdminSystemInfo> {
    return apiClient.get<AdminSystemInfo>('/api/v1/admin/system');
  },

  async getDlqJobs(queue?: string, start = 0, limit = 50): Promise<AdminDlqJob[]> {
    return apiClient.get<AdminDlqJob[]>('/api/v1/admin/dlq', {
      params: { queue, start, limit },
    });
  },

  async retryDlqJob(queueName: string, jobId: string) {
    return apiClient.post<{ success: boolean; message: string }>(
      `/api/v1/admin/dlq/${queueName}/${jobId}/retry`,
      {}
    );
  },

  async discardDlqJob(queueName: string, jobId: string) {
    return apiClient.delete<{ success: boolean; message: string }>(
      `/api/v1/admin/dlq/${queueName}/${jobId}`
    );
  },

  async bulkRetryDlq(queueName: string, count = 100) {
    return apiClient.post<{ retriedCount: number }>('/api/v1/admin/dlq/bulk-retry', {
      queueName,
      count,
    });
  },

  async getFeatureFlags(): Promise<AdminFeatureFlag[]> {
    return apiClient.get<AdminFeatureFlag[]>('/api/v1/admin/feature-flags');
  },

  async createFeatureFlag(data: Partial<AdminFeatureFlag>) {
    return apiClient.post<AdminFeatureFlag>('/api/v1/admin/feature-flags', data);
  },

  async updateFeatureFlag(id: string, data: Partial<AdminFeatureFlag>) {
    return apiClient.put<AdminFeatureFlag>(`/api/v1/admin/feature-flags/${id}`, data);
  },

  async deleteFeatureFlag(id: string) {
    return apiClient.delete<{ success: boolean }>(`/api/v1/admin/feature-flags/${id}`);
  },
};
