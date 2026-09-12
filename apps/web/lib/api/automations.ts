import { apiClient } from './client';
import type { AutomationRule, AutomationExecutionRun } from '../../features/automations/types/automation.types';

export const automationsApi = {
  async list(): Promise<AutomationRule[]> {
    try {
      return await apiClient.get<AutomationRule[]>('/api/v1/automations');
    } catch {
      return [];
    }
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
    try {
      return await apiClient.get<AutomationExecutionRun[]>(`/api/v1/automations/${automationId}/runs`);
    } catch {
      return [];
    }
  },
};
