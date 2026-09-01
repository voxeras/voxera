import { apiClient } from './client';
import {
  AnalyticsDashboard,
  CustomMetricDefinition,
  AnalyticsAnomaly,
  CompetitorProfile,
} from '@voxera/types';

export const analyticsDashboardsApi = {
  // Dashboards
  listDashboards: async (workspaceId?: string) => {
    return apiClient.get<AnalyticsDashboard[]>(
      workspaceId ? `/api/v1/analytics/dashboards?workspaceId=${workspaceId}` : '/api/v1/analytics/dashboards'
    );
  },

  getDashboard: async (dashboardId: string) => {
    return apiClient.get<AnalyticsDashboard>(`/api/v1/analytics/dashboards/${dashboardId}`);
  },

  createDashboard: async (data: Partial<AnalyticsDashboard>) => {
    return apiClient.post<AnalyticsDashboard>('/api/v1/analytics/dashboards', data);
  },

  updateDashboard: async (dashboardId: string, data: Partial<AnalyticsDashboard>) => {
    return apiClient.patch<AnalyticsDashboard>(`/api/v1/analytics/dashboards/${dashboardId}`, data);
  },

  deleteDashboard: async (dashboardId: string) => {
    return apiClient.delete(`/api/v1/analytics/dashboards/${dashboardId}`);
  },

  // Custom Metrics
  listCustomMetrics: async () => {
    return apiClient.get<CustomMetricDefinition[]>('/api/v1/analytics/custom-metrics');
  },

  createCustomMetric: async (data: { name: string; key: string; formula: string; format?: string; description?: string }) => {
    return apiClient.post<CustomMetricDefinition>('/api/v1/analytics/custom-metrics', data);
  },

  deleteCustomMetric: async (metricId: string) => {
    return apiClient.delete(`/api/v1/analytics/custom-metrics/${metricId}`);
  },

  // Anomalies
  listAnomalies: async (status?: string) => {
    return apiClient.get<AnalyticsAnomaly[]>(
      status ? `/api/v1/analytics/anomalies?status=${status}` : '/api/v1/analytics/anomalies'
    );
  },

  updateAnomalyStatus: async (anomalyId: string, status: string) => {
    return apiClient.patch<AnalyticsAnomaly>(`/api/v1/analytics/anomalies/${anomalyId}`, { status });
  },

  // Competitors & Benchmarks
  listCompetitors: async () => {
    return apiClient.get<CompetitorProfile[]>('/api/v1/analytics/competitors');
  },

  addCompetitor: async (data: { name: string; provider: string; externalAccountId: string; profileUrl?: string; tags?: string[] }) => {
    return apiClient.post<CompetitorProfile>('/api/v1/analytics/competitors', data);
  },

  deleteCompetitor: async (competitorId: string) => {
    return apiClient.delete(`/api/v1/analytics/competitors/${competitorId}`);
  },

  getBenchmarks: async () => {
    return apiClient.get<any>('/api/v1/analytics/benchmarks');
  },
};
