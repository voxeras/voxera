import mongoose, { Schema, Document } from 'mongoose';

export interface SocialMetricSnapshotDocument extends Document {
  organizationId: string;
  workspaceId?: string;
  provider: string;
  socialProviderAccountId: string;
  contentId?: string;
  publicationId?: string;
  metricDate: Date;
  metrics: {
    impressions: number;
    reach: number;
    engagement: number;
    likes: number;
    comments: number;
    shares: number;
    saves: number;
    clicks: number;
    videoViews: number;
    watchTime: number;
    followers: number;
    profileViews: number;
  };
  metadata?: Record<string, unknown>;
  createdAt: Date;
}

const SocialMetricSnapshotSchema = new Schema<SocialMetricSnapshotDocument>(
  {
    organizationId: { type: String, required: true, index: true },
    workspaceId: { type: String, index: true },
    provider: { type: String, required: true, index: true },
    socialProviderAccountId: { type: String, required: true, index: true },
    contentId: { type: String, index: true },
    publicationId: { type: String, index: true },
    metricDate: { type: Date, required: true, index: true },
    metrics: {
      impressions: { type: Number, default: 0 },
      reach: { type: Number, default: 0 },
      engagement: { type: Number, default: 0 },
      likes: { type: Number, default: 0 },
      comments: { type: Number, default: 0 },
      shares: { type: Number, default: 0 },
      saves: { type: Number, default: 0 },
      clicks: { type: Number, default: 0 },
      videoViews: { type: Number, default: 0 },
      watchTime: { type: Number, default: 0 },
      followers: { type: Number, default: 0 },
      profileViews: { type: Number, default: 0 },
    },
    metadata: { type: Schema.Types.Mixed },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    collection: 'social_metric_snapshots',
  }
);

// Compound query indexes
SocialMetricSnapshotSchema.index({ organizationId: 1, metricDate: 1 });
SocialMetricSnapshotSchema.index({ workspaceId: 1, metricDate: 1 });
SocialMetricSnapshotSchema.index({ provider: 1, metricDate: 1 });
SocialMetricSnapshotSchema.index({ publicationId: 1, metricDate: 1 });
SocialMetricSnapshotSchema.index({ socialProviderAccountId: 1, metricDate: 1 });

export const SocialMetricSnapshotModel =
  mongoose.models.SocialMetricSnapshot ||
  mongoose.model<SocialMetricSnapshotDocument>(
    'SocialMetricSnapshot',
    SocialMetricSnapshotSchema
  );
