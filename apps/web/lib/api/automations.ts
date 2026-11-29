import { apiClient } from './client';
import type { AutomationRule, AutomationExecutionRun } from '../../features/automations/types/automation.types';

export const automationsApi = {
  async list(): Promise<AutomationRule[]> {
    // Errors propagate so the UI can show them instead of an empty or fake-success state.
    return apiClient.get<AutomationRule[]>('/api/v1/automations');
  },

  async getById(automationId: string): Promise<AutomationRule> {
    return apiClient.get<AutomationRule>(`/api/v1/automations/${automationId}`);
  },

  async create(data: Partial<AutomationRule>): Promise<AutomationRule> {
    return apiClient.post<AutomationRule>('/api/v1/automations', data);
  },

  async update(automationId: string, data: Partial<AutomationRule>): Promise<AutomationRule> {
    return apiClient.patch<AutomationRule>(`/api/v1/automations/${automationId}`, data);
  },

  async delete(automationId: string): Promise<{ success: boolean }> {
    return apiClient.delete<{ success: boolean }>(`/api/v1/automations/${automationId}`);
  },

  async getRuns(automationId: string): Promise<AutomationExecutionRun[]> {
    // Errors propagate so the UI can show them instead of an empty or fake-success state.
    return apiClient.get<AutomationExecutionRun[]>(`/api/v1/automations/${automationId}/runs`);
  },
};
