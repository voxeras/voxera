import mongoose, { Schema, Document } from 'mongoose';

export interface ICompetitorSnapshotDocument extends Document {
  organizationId: string;
  competitorId: string;
  provider: string;
  capturedAt: Date;
  subscribers: number | null;
  views: number | null;
  videoCount: number | null;
  lastVideoViews: number | null;
  lastVideoTitle: string | null;
  note: string | null;
}

const CompetitorSnapshotSchema = new Schema<ICompetitorSnapshotDocument>(
  {
    organizationId: { type: String, required: true, index: true },
    competitorId: { type: String, required: true, index: true },
    provider: { type: String, required: true },
    capturedAt: { type: Date, required: true, index: true },
    subscribers: { type: Number, default: null },
    views: { type: Number, default: null },
    videoCount: { type: Number, default: null },
    lastVideoViews: { type: Number, default: null },
    lastVideoTitle: { type: String, default: null },
    note: { type: String, default: null },
  },
  { timestamps: true, collection: 'competitor_snapshots' }
);

CompetitorSnapshotSchema.index({ organizationId: 1, competitorId: 1, capturedAt: -1 });

export const CompetitorSnapshotModel = mongoose.model<ICompetitorSnapshotDocument>(
  'competitor_snapshot',
  CompetitorSnapshotSchema
);
