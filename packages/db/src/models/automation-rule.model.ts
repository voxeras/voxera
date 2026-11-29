import { Schema, model, type Document } from 'mongoose';
import type { AutomationRule } from '@voxera/types';

export interface AutomationRuleDocument extends Omit<AutomationRule, '_id'>, Document {}

const automationRuleSchema = new Schema<AutomationRuleDocument>(
  {
    organizationId: { type: String, required: true, index: true },
    workspaceId: { type: String, required: true, index: true },
    name: { type: String, required: true },
    description: String,
    enabled: { type: Boolean, default: true, index: true },
    trigger: {
      type: {
        type: String,
        enum: [
          'publication.completed',
          'publication.failed',
          'approval.approved',
          'approval.rejected',
          'inbox.message_received',
          'listening.alert_triggered',
          'social.account_expired',
        ],
        required: true,
      },
      config: { type: Schema.Types.Mixed, default: {} },
    },
    conditions: [
      {
        id: { type: String, required: true },
        field: { type: String, required: true },
        operator: {
          type: String,
          enum: ['equals', 'contains', 'greater_than', 'less_than', 'matches_sentiment', 'matches_intent'],
          required: true,
        },
        value: { type: Schema.Types.Mixed, required: true },
      },
    ],
    actions: [
      {
        id: { type: String, required: true },
        type: {
          type: String,
          enum: [
            'send_notification',
            'assign_conversation',
            'change_priority',
            'add_tag',
            'call_webhook',
            'send_reply',
            'assign_round_robin',
            'ai_answer',
          ],
          required: true,
        },
        config: { type: Schema.Types.Mixed, default: {} },
      },
    ],
    stats: {
      runsCount: { type: Number, default: 0 },
      successRate: { type: Number, default: 100 },
      lastRunAt: { type: Date, default: null },
    },
    createdBy: { type: String, required: true },
    deletedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    collection: 'automations',
  }
);

export const AutomationRuleModel = model<AutomationRuleDocument>(
  'AutomationRule',
  automationRuleSchema
);
