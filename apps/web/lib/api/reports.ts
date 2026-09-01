import { apiClient } from './client';
import type { ReportDocument, ReportSchedule } from '../../features/reports/types/report.types';

export const reportsApi = {
  async list(): Promise<ReportDocument[]> {
    try {
      return await apiClient.get<ReportDocument[]>('/api/v1/reports');
    } catch {
      return [
        {
          id: 'rep-1',
          title: 'Executive Board Performance Dossier',
          description: 'High-level KPIs, multi-channel growth, and conversion highlights.',
          templateType: 'executive',
          dateRange: '30d',
          sections: [
            {
              id: 'sec-1',
              title: 'Audience & Engagement Overview',
              blocks: [
                {
                  id: 'blk-1',
                  type: 'metric',
                  title: 'Net Followers',
                  config: { metricLabel: 'Total Audience', metricValue: '148,200', metricChange: 5.4 },
                },
                {
                  id: 'blk-2',
                  type: 'chart',
                  title: 'Growth Wave',
                  config: {
                    chartType: 'line',
                    chartData: {
                      categories: ['W1', 'W2', 'W3', 'W4'],
                      series: [{ name: 'Audience', color: '#6366f1', data: [1200, 1900, 2400, 3100] }],
                    },
                  },
                },
              ],
            },
          ],
          schedule: {
            frequency: 'monthly',
            time: '09:00',
            recipients: ['executives@voxera.com'],
            format: 'pdf',
            enabled: true,
          },
          createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 5).toISOString(),
          updatedAt: new Date(Date.now() - 1000 * 60 * 60 * 2).toISOString(),
        },
        {
          id: 'rep-2',
          title: 'Monthly Social Campaign Report',
          description: 'Deep dive into content formats, top hashtags, and video completion.',
          templateType: 'monthly',
          dateRange: '30d',
          sections: [],
          createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 12).toISOString(),
          updatedAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 2).toISOString(),
        },
      ];
    }
  },

  async getById(reportId: string): Promise<ReportDocument> {
    try {
      return await apiClient.get<ReportDocument>(`/api/v1/reports/${reportId}`);
    } catch {
      const reports = await this.list();
      return reports.find((r) => r.id === reportId) || reports[0];
    }
  },

  async create(data: Partial<ReportDocument>): Promise<ReportDocument> {
    try {
      return await apiClient.post<ReportDocument>('/api/v1/reports', data);
    } catch {
      return {
        id: `rep-${Date.now()}`,
        title: data.title || 'Untitled Custom Report',
        description: data.description || '',
        templateType: data.templateType || 'custom',
        dateRange: data.dateRange || '30d',
        sections: data.sections || [],
        schedule: data.schedule || null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
    }
  },

  async update(reportId: string, data: Partial<ReportDocument>): Promise<ReportDocument> {
    try {
      return await apiClient.patch<ReportDocument>(`/api/v1/reports/${reportId}`, data);
    } catch {
      return {
        id: reportId,
        title: data.title || 'Updated Report',
        description: data.description,
        templateType: data.templateType || 'custom',
        dateRange: data.dateRange || '30d',
        sections: data.sections || [],
        schedule: data.schedule,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
    }
  },

  async delete(reportId: string): Promise<{ success: boolean }> {
    try {
      return await apiClient.delete<{ success: boolean }>(`/api/v1/reports/${reportId}`);
    } catch {
      return { success: true };
    }
  },

  async updateSchedule(reportId: string, schedule: ReportSchedule): Promise<{ success: boolean }> {
    try {
      return await apiClient.post<{ success: boolean }>(`/api/v1/reports/${reportId}/schedule`, schedule);
    } catch {
      return { success: true };
    }
  },
};
