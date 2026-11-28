import { apiClient } from './client';

export interface InboxSettings {
  timezone: string;
  businessHours: Array<{ day: number; start: string; end: string }>;
  away: { enabled: boolean; text: string };
  sla: { enabled: boolean; minutes: { low: number; normal: number; high: number; urgent: number } };
  automatedFooter: string;
}

export interface KnowledgeArticle {
  _id: string;
  title: string;
  body: string;
  enabled: boolean;
  updatedAt: string;
}

export const inboxAutomationApi = {
  getSettings: () => apiClient.get<InboxSettings>('/api/v1/inbox-automation/settings'),
  saveSettings: (s: InboxSettings) =>
    apiClient.put<InboxSettings>('/api/v1/inbox-automation/settings', {
      timezone: s.timezone,
      businessHours: s.businessHours,
      away: s.away,
      sla: s.sla,
      automatedFooter: s.automatedFooter,
    }),
  listKnowledge: () => apiClient.get<KnowledgeArticle[]>('/api/v1/inbox-automation/knowledge'),
  createKnowledge: (a: { title: string; body: string; enabled: boolean }) => apiClient.post<KnowledgeArticle>('/api/v1/inbox-automation/knowledge', a),
  updateKnowledge: (id: string, a: { title: string; body: string; enabled: boolean }) => apiClient.put<KnowledgeArticle>(`/api/v1/inbox-automation/knowledge/${id}`, a),
  deleteKnowledge: (id: string) => apiClient.delete(`/api/v1/inbox-automation/knowledge/${id}`),
};
