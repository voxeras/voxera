import { Schema, model, type Document } from 'mongoose';
import type { AnalyticsMetric } from '@voxera/types';

export interface AnalyticsMetricDocument extends Omit<AnalyticsMetric, '_id'>, Document {
  payload?: unknown;
}

const analyticsMetricSchema = new Schema<AnalyticsMetricDocument>(
  {
    organizationId: { type: String, required: true, index: true },
    workspaceId: { type: String, required: true, index: true },
    socialProviderAccountId: { type: String, required: true, index: true },
    provider: { type: String, required: true },
    entityType: { type: String, enum: ['account', 'content', 'publication', 'audience'], required: true },
    entityId: { type: String, required: true, index: true },
    metric: { type: String, required: true },
    value: { type: Number, required: true },
    dimensions: {
      country: String,
      city: String,
      ageRange: String,
      gender: String,
      device: String,
      contentType: String,
    },
    measuredAt: { type: Date, required: true },
    collectedAt: { type: Date, default: Date.now },
    payload: { type: Schema.Types.Mixed },
    deletedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    collection: 'analytics_metrics',
  }
);

analyticsMetricSchema.index({ organizationId: 1, workspaceId: 1, metric: 1, measuredAt: -1 });
analyticsMetricSchema.index({ socialProviderAccountId: 1, measuredAt: -1 });

export const AnalyticsMetricModel = model<AnalyticsMetricDocument>(
  'AnalyticsMetric',
  analyticsMetricSchema
);
