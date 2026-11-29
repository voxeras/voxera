import { apiClient } from './client';

export interface HelpdeskTicketLink {
  ticketId: number;
  url: string;
  status: string;
  updatedAt?: string;
}

export interface ConversationCrmStatus {
  zendesk: { connected: boolean; twoWaySync?: boolean; ticket: HelpdeskTicketLink | null };
  freshdesk?: { connected: boolean; ticket: HelpdeskTicketLink | null };
  salesforce: { connected: boolean; lead: { leadId: string; url: string; createdAt: string; lastActivityAt: string | null } | null };
  hubspot?: { connected: boolean; deal: { dealId: string; contactId: string; url: string | null; createdAt: string; lastNoteAt: string | null } | null };
}

export const crmApi = {
  status: (conversationId: string) => apiClient.get<ConversationCrmStatus>(`/api/v1/crm/conversations/${conversationId}`),
  createZendeskTicket: (conversationId: string, body: { subject?: string; priority?: string } = {}) =>
    apiClient.post(`/api/v1/crm/conversations/${conversationId}/zendesk-ticket`, body),
  createFreshdeskTicket: (conversationId: string, body: { subject?: string; priority?: string } = {}) =>
    apiClient.post(`/api/v1/crm/conversations/${conversationId}/freshdesk-ticket`, body),
  createSalesforceLead: (conversationId: string, body: { company?: string; email?: string } = {}) =>
    apiClient.post(`/api/v1/crm/conversations/${conversationId}/salesforce-lead`, body),
  logSalesforceActivity: (conversationId: string, note?: string) =>
    apiClient.post(`/api/v1/crm/conversations/${conversationId}/salesforce-activity`, note ? { note } : {}),
  createHubSpotDeal: (conversationId: string, body: { name?: string; amount?: number } = {}) =>
    apiClient.post(`/api/v1/crm/conversations/${conversationId}/hubspot-deal`, body),
  logHubSpotNote: (conversationId: string, note?: string) =>
    apiClient.post(`/api/v1/crm/conversations/${conversationId}/hubspot-note`, note ? { note } : {}),
  enableZendeskSync: () => apiClient.post<{ enabled: boolean }>('/api/v1/crm/zendesk/sync', {}),
  disableZendeskSync: () => apiClient.delete<{ enabled: boolean }>('/api/v1/crm/zendesk/sync'),
};
