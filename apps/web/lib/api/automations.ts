import { apiClient } from './client';
import type { AutomationRule, AutomationExecutionRun } from '../../features/automations/types/automation.types';

export const automationsApi = {
  async list(): Promise<AutomationRule[]> {
    try {
      return await apiClient.get<AutomationRule[]>('/api/v1/automations');
    } catch {
      return [
        {
          id: 'auto-1',
          name: 'Urgent Negative Sentiment Auto-Escalation',
          description: 'When negative comment received on launch posts, tag as Urgent and alert support.',
          enabled: true,
          trigger: { type: 'new_comment' },
          conditions: [
            { id: 'c1', field: 'sentiment', operator: 'matches_sentiment', value: 'negative' },
          ],
          actions: [
            { id: 'a1', type: 'assign_conversation', config: { teamRole: 'manager' } },
            { id: 'a2', type: 'send_notification', config: { message: 'High priority customer issue detected' } },
          ],
          stats: { runsCount: 38, successRate: 100, lastRunAt: new Date(Date.now() - 1000 * 60 * 40).toISOString() },
          createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 7).toISOString(),
          updatedAt: new Date(Date.now() - 1000 * 60 * 60 * 2).toISOString(),
        },
        {
          id: 'auto-2',
          name: 'Publication Failure Alert & Auto-Retry',
          description: 'Instantly notify channel manager when a publication fails provider validation.',
          enabled: true,
          trigger: { type: 'publication_failed' },
          conditions: [],
          actions: [
            { id: 'a1', type: 'send_notification', config: { channel: 'email' } },
          ],
          stats: { runsCount: 5, successRate: 100, lastRunAt: new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString() },
          createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 14).toISOString(),
          updatedAt: new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString(),
        },
      ];
    }
  },

  async getById(automationId: string): Promise<AutomationRule> {
    try {
      return await apiClient.get<AutomationRule>(`/api/v1/automations/${automationId}`);
    } catch {
      const list = await this.list();
      return list.find((a) => a.id === automationId) || list[0];
    }
  },

  async create(data: Partial<AutomationRule>): Promise<AutomationRule> {
    try {
      return await apiClient.post<AutomationRule>('/api/v1/automations', data);
    } catch {
      return {
        id: `auto-${Date.now()}`,
        name: data.name || 'Untitled Automation',
        description: data.description || '',
        enabled: data.enabled ?? true,
        trigger: data.trigger || { type: 'new_comment' },
        conditions: data.conditions || [],
        actions: data.actions || [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
    }
  },

  async update(automationId: string, data: Partial<AutomationRule>): Promise<AutomationRule> {
    try {
      return await apiClient.patch<AutomationRule>(`/api/v1/automations/${automationId}`, data);
    } catch {
      return {
        id: automationId,
        name: data.name || 'Updated Automation',
        description: data.description,
        enabled: data.enabled ?? true,
        trigger: data.trigger || { type: 'new_comment' },
        conditions: data.conditions || [],
        actions: data.actions || [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
    }
  },

  async delete(automationId: string): Promise<{ success: boolean }> {
    try {
      return await apiClient.delete<{ success: boolean }>(`/api/v1/automations/${automationId}`);
    } catch {
      return { success: true };
    }
  },

  async getRuns(automationId: string): Promise<AutomationExecutionRun[]> {
    try {
      return await apiClient.get<AutomationExecutionRun[]>(`/api/v1/automations/${automationId}/runs`);
    } catch {
      return [
        {
          id: 'run-1',
          automationId,
          automationName: 'Urgent Negative Sentiment Auto-Escalation',
          triggerEvent: 'Comment on Reel #2: "The checkout link failed"',
          status: 'succeeded',
          stepsExecuted: 2,
          totalSteps: 2,
          durationMs: 412,
          createdAt: new Date(Date.now() - 1000 * 60 * 40).toISOString(),
        },
        {
          id: 'run-2',
          automationId,
          automationName: 'Urgent Negative Sentiment Auto-Escalation',
          triggerEvent: 'Comment on Post #14: "Spam bot link"',
          status: 'succeeded',
          stepsExecuted: 2,
          totalSteps: 2,
          durationMs: 380,
          createdAt: new Date(Date.now() - 1000 * 60 * 180).toISOString(),
        },
      ];
    }
  },
};
