import { apiClient } from './client';
import type { ReportDocument, ReportSchedule } from '../../features/reports/types/report.types';

export const reportsApi = {
  async list(): Promise<ReportDocument[]> {
    try {
      return await apiClient.get<ReportDocument[]>('/api/v1/reports');
    } catch {
      return [];
    }
  },

  async getById(reportId: string): Promise<ReportDocument> {
    return apiClient.get<ReportDocument>(`/api/v1/reports/${reportId}`);
  },

  async create(data: Partial<ReportDocument>): Promise<ReportDocument> {
    return apiClient.post<ReportDocument>('/api/v1/reports', data);
  },

  async update(reportId: string, data: Partial<ReportDocument>): Promise<ReportDocument> {
    return apiClient.patch<ReportDocument>(`/api/v1/reports/${reportId}`, data);
  },

  async delete(reportId: string): Promise<{ success: boolean }> {
    return apiClient.delete<{ success: boolean }>(`/api/v1/reports/${reportId}`);
  },

  async updateSchedule(reportId: string, schedule: ReportSchedule): Promise<{ success: boolean }> {
    return apiClient.post<{ success: boolean }>(`/api/v1/reports/${reportId}/schedule`, schedule);
  },
};
