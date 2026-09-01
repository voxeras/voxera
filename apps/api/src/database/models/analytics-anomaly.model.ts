import mongoose, { Schema, Document } from 'mongoose';
import { AnalyticsAnomaly } from '@voxera/types';

export interface AnalyticsAnomalyDocument
  extends Omit<AnalyticsAnomaly, '_id' | 'createdAt' | 'updatedAt'>,
    Document {}

const AnalyticsAnomalySchema = new Schema<AnalyticsAnomalyDocument>(
  {
    organizationId: {
      type: String,
      required: true,
      index: true,
    },
    workspaceId: {
      type: String,
      index: true,
    },
    deletedAt: {
      type: Date,
      default: null,
      index: true,
    },
    provider: {
      type: String,
      required: true,
      index: true,
    },
    metric: {
      type: String,
      required: true,
    },
    severity: {
      type: String,
      enum: ['info', 'warning', 'critical'],
      default: 'warning',
      index: true,
    },
    status: {
      type: String,
      enum: ['detected', 'acknowledged', 'dismissed', 'resolved'],
      default: 'detected',
      index: true,
    },
    expectedValue: {
      type: Number,
      required: true,
    },
    actualValue: {
      type: Number,
      required: true,
    },
    deviationPercentage: {
      type: Number,
      required: true,
    },
    zScore: {
      type: Number,
      required: true,
    },
    detectedAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
    acknowledgedBy: {
      type: String,
    },
    acknowledgedAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
    collection: 'analytics_anomalies',
  }
);

AnalyticsAnomalySchema.index({ organizationId: 1, status: 1, detectedAt: -1 });

export const AnalyticsAnomalyModel =
  mongoose.models.AnalyticsAnomaly ||
  mongoose.model<AnalyticsAnomalyDocument>('AnalyticsAnomaly', AnalyticsAnomalySchema);
