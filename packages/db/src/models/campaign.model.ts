import mongoose, { Schema, Document } from 'mongoose';

export interface ICampaignDocument extends Document {
  organizationId: string;
  workspaceId: string;
  name: string;
  startsAt: Date;
  endsAt: Date;
  createdBy: string;
  deletedAt: Date | null;
}

const CampaignSchema = new Schema<ICampaignDocument>(
  {
    organizationId: { type: String, required: true, index: true },
    workspaceId: { type: String, required: true, index: true },
    name: { type: String, required: true, trim: true },
    startsAt: { type: Date, required: true },
    endsAt: { type: Date, required: true },
    createdBy: { type: String, required: true },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

CampaignSchema.index({ organizationId: 1, workspaceId: 1, deletedAt: 1 });

export const CampaignModel = mongoose.model<ICampaignDocument>('campaign', CampaignSchema);
