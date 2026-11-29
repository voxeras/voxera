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

export type ChatbotStep =
  | { id: string; type: 'message'; text: string; next: string | null }
  | { id: string; type: 'question'; text: string; options: Array<{ label: string; next: string | null }> }
  | { id: string; type: 'collect'; text: string; field: 'email' | 'phone' | 'name' | 'order' | 'text'; next: string | null }
  | { id: string; type: 'branch'; routes: Array<{ intent: string; next: string | null }>; defaultNext: string | null }
  | { id: string; type: 'lookup'; foundNext: string | null; notFoundNext: string | null }
  | { id: string; type: 'handoff'; text: string; tag: string | null }
  | { id: string; type: 'end'; text: string };

export interface ChatbotFlow {
  _id?: string;
  name: string;
  enabled: boolean;
  trigger: { type: 'keyword' | 'new_conversation'; keywords: string[]; providers: string[] };
  steps: ChatbotStep[];
  startStepId: string;
  timeoutMinutes: number;
}

export interface FlowSimulation {
  transcript: Array<{ from: 'customer' | 'bot'; text: string; quickReplies?: string[] }>;
  status: 'active' | 'done' | 'handoff' | 'timeout';
  vars: Record<string, string>;
  handoffReason: string | null;
}

const flowBody = (f: ChatbotFlow) => ({
  name: f.name,
  enabled: f.enabled,
  trigger: f.trigger,
  steps: f.steps,
  startStepId: f.startStepId,
  timeoutMinutes: f.timeoutMinutes,
});

export const inboxAutomationApi = {
  listFlows: () => apiClient.get<Array<ChatbotFlow & { _id: string }>>('/api/v1/inbox-automation/flows'),
  createFlow: (f: ChatbotFlow) => apiClient.post<ChatbotFlow>('/api/v1/inbox-automation/flows', flowBody(f)),
  updateFlow: (id: string, f: ChatbotFlow) => apiClient.put<ChatbotFlow>(`/api/v1/inbox-automation/flows/${id}`, flowBody(f)),
  deleteFlow: (id: string) => apiClient.delete(`/api/v1/inbox-automation/flows/${id}`),
  simulateFlow: (f: ChatbotFlow, messages: string[], buttons = false) => apiClient.post<FlowSimulation>('/api/v1/inbox-automation/flows/simulate', { flow: flowBody(f), messages, buttons }),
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
