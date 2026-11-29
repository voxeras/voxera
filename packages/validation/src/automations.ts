import { z } from 'zod';

export const automationConditionSchema = z.object({
  id: z.string(),
  field: z.string().min(1),
  operator: z.enum(['equals', 'contains', 'greater_than', 'less_than', 'matches_sentiment', 'matches_intent']),
  value: z.union([z.string(), z.number()]),
});

export const automationActionSchema = z.object({
  id: z.string(),
  type: z.enum(['send_notification', 'assign_conversation', 'change_priority', 'add_tag', 'call_webhook', 'send_reply', 'assign_round_robin', 'ai_answer']),
  config: z.record(z.string(), z.unknown()).optional().default({}),
});

export const createAutomationSchema = z.object({
  name: z.string().min(2).max(150),
  description: z.string().max(500).optional(),
  enabled: z.boolean().optional().default(true),
  trigger: z.object({
    type: z.enum([
      'publication.completed',
      'publication.failed',
      'approval.approved',
      'approval.rejected',
      'inbox.message_received',
      'listening.alert_triggered',
      'social.account_expired',
    ]),
    config: z.record(z.string(), z.unknown()).optional(),
  }),
  conditions: z.array(automationConditionSchema).optional().default([]),
  actions: z.array(automationActionSchema).min(1),
});
