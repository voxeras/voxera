import { Schema, model, type Document } from 'mongoose';
import type { ListeningAlertRule } from '@voxera/types';

export interface ListeningAlertRuleDocument extends Omit<ListeningAlertRule, '_id'>, Document {}

const listeningAlertRuleSchema = new Schema<ListeningAlertRuleDocument>(
  {
    organizationId: { type: String, required: true, index: true },
    workspaceId: { type: String, required: true, index: true },
    queryId: { type: String, required: true, index: true },
    name: { type: String, required: true },
    thresholdType: {
      type: String,
      enum: ['volume_spike', 'negative_sentiment_spike', 'influencer_mention', 'relative_spike'],
      required: true,
    },
    thresholdValue: { type: Number, required: true },
    evaluationWindowMinutes: { type: Number, default: 60 },
    channels: {
      type: [String],
      enum: ['email', 'in_app', 'webhook'],
      default: ['in_app'],
    },
    enabled: { type: Boolean, default: true },
    lastTriggeredAt: { type: Date, default: null },
    deletedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    collection: 'listening_alert_rules',
  }
);

export const ListeningAlertRuleModel = model<ListeningAlertRuleDocument>(
  'ListeningAlertRule',
  listeningAlertRuleSchema
);
