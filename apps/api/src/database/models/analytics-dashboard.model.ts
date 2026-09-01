import mongoose, { Schema, Document } from 'mongoose';
import { AnalyticsDashboard } from '@voxera/types';

export interface AnalyticsDashboardDocument
  extends Omit<AnalyticsDashboard, '_id' | 'createdAt' | 'updatedAt'>,
    Document {}

const DashboardWidgetSchema = new Schema(
  {
    id: { type: String, required: true },
    title: { type: String, required: true },
    type: {
      type: String,
      enum: [
        'metric_card',
        'time_series_chart',
        'bar_chart',
        'pie_chart',
        'data_table',
        'leaderboard',
        'growth_chart',
        'heatmap',
        'comparison_widget',
      ],
      required: true,
    },
    metrics: [{ type: String, required: true }],
    provider: { type: String },
    timeframe: { type: String },
    config: { type: Schema.Types.Mixed },
  },
  { _id: false }
);

const DashboardLayoutSchema = new Schema(
  {
    widgetId: { type: String, required: true },
    x: { type: Number, required: true },
    y: { type: Number, required: true },
    w: { type: Number, required: true },
    h: { type: Number, required: true },
  },
  { _id: false }
);

const AnalyticsDashboardSchema = new Schema<AnalyticsDashboardDocument>(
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
    name: {
      type: String,
      required: true,
    },
    description: {
      type: String,
    },
    layout: [DashboardLayoutSchema],
    widgets: [DashboardWidgetSchema],
    visibility: {
      type: String,
      enum: ['private', 'workspace', 'organization'],
      default: 'workspace',
      index: true,
    },
    createdBy: {
      type: String,
      required: true,
    },
  },
  {
    timestamps: true,
    collection: 'analytics_dashboards',
  }
);

AnalyticsDashboardSchema.index({ organizationId: 1, workspaceId: 1, deletedAt: 1 });

export const AnalyticsDashboardModel =
  mongoose.models.AnalyticsDashboard ||
  mongoose.model<AnalyticsDashboardDocument>(
    'AnalyticsDashboard',
    AnalyticsDashboardSchema
  );
