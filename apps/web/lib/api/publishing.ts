import { apiClient } from './client';

export interface ScheduleImportRow {
  text: string;
  date: string;
  time: string;
  timezone: string;
  accountId: string;
}

export const publishingApi = {
  async importSchedule(rows: ScheduleImportRow[]): Promise<{
    scheduled: number;
    errors: Array<{ row: number; message: string }>;
  }> {
    return apiClient.post('/api/v1/publishing/import', { rows });
  },
};
