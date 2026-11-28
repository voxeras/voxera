import { apiClient } from './client';

export interface ConversationCrmStatus {
  zendesk: { connected: boolean; ticket: { ticketId: number; url: string; status: string; updatedAt?: string } | null };
  salesforce: { connected: boolean; lead: { leadId: string; url: string; createdAt: string; lastActivityAt: string | null } | null };
}

export const crmApi = {
  status: (conversationId: string) => apiClient.get<ConversationCrmStatus>(`/api/v1/crm/conversations/${conversationId}`),
  createZendeskTicket: (conversationId: string, body: { subject?: string; priority?: string } = {}) =>
    apiClient.post(`/api/v1/crm/conversations/${conversationId}/zendesk-ticket`, body),
  createSalesforceLead: (conversationId: string, body: { company?: string; email?: string } = {}) =>
    apiClient.post(`/api/v1/crm/conversations/${conversationId}/salesforce-lead`, body),
  logSalesforceActivity: (conversationId: string, note?: string) =>
    apiClient.post(`/api/v1/crm/conversations/${conversationId}/salesforce-activity`, note ? { note } : {}),
};
