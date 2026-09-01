import { Schema, model, type Document } from 'mongoose';
import type { AnalyticsAggregate } from '@voxera/types';

export interface AnalyticsAggregateDocument extends Omit<AnalyticsAggregate, '_id'>, Document {}

const analyticsAggregateSchema = new Schema<AnalyticsAggregateDocument>(
  {
    organizationId: { type: String, required: true, index: true },
    workspaceId: { type: String, required: true, index: true },
    socialProviderAccountId: { type: String, index: true },
    provider: { type: String },
    periodType: { type: String, enum: ['day', 'week', 'month'], required: true },
    periodKey: { type: String, required: true, index: true },
    impressions: { type: Number, default: 0 },
    reach: { type: Number, default: 0 },
    engagements: { type: Number, default: 0 },
    engagementRate: { type: Number, default: 0 },
    clicks: { type: Number, default: 0 },
    videoViews: { type: Number, default: 0 },
    followersNet: { type: Number, default: 0 },
    postsPublishedCount: { type: Number, default: 0 },
    deletedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    collection: 'analytics_aggregates',
  }
);

analyticsAggregateSchema.index(
  { organizationId: 1, workspaceId: 1, periodType: 1, periodKey: 1, provider: 1 },
  { unique: true }
);

export const AnalyticsAggregateModel = model<AnalyticsAggregateDocument>(
  'AnalyticsAggregate',
  analyticsAggregateSchema
);
