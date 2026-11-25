import { apiClient } from './client';
import type { Publication } from '@voxera/types';

export interface CalendarEventItem {
  publication: Publication;
  contentItem?: unknown;
  socialAccount?: unknown;
}

export const calendarApi = {
  async getCalendarView(params: {
    from: string;
    to: string;
    status?: string;
    provider?: string;
    campaignId?: string;
    label?: string;
  }): Promise<Publication[]> {
    return apiClient.get<Publication[]>('/api/v1/publishing/calendar', { params });
  },
};
