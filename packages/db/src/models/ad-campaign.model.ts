import mongoose, { Schema, Document } from 'mongoose';

export interface IAdCampaignDocument extends Document {
  organizationId: string;
  workspaceId: string;
  adAccountId: string;
  provider: string;
  name: string;
  dailyBudget: number;
  sourceId: string;
  objective: string | null;
  country: string | null;
  audienceId: string | null;
  pixelId: string | null;
  status: 'paused' | 'on' | 'refused';
  networkCampaignId: string | null;
  networkGroupId: string | null;
  networkAdId: string | null;
  note: string | null;
  /** Boosted post, when the campaign came from Boost. */
  publicationId: string | null;
  endsAt: Date | null;
  totalBudget: number | null;
  approval: { required: boolean; approvedBy: string | null; approvedAt: Date | null };
  /** Last numbers pulled from the network (the worker refreshes them every 6 hours). */
  results: {
    impressions: number;
    clicks: number;
    spend: number;
    reach: number | null;
    syncedAt: Date | null;
    error: string | null;
  } | null;
  createdBy: string;
  deletedAt: Date | null;
}

const AdCampaignSchema = new Schema<IAdCampaignDocument>(
  {
    organizationId: { type: String, required: true, index: true },
    workspaceId: { type: String, required: true, index: true },
    adAccountId: { type: String, required: true },
    provider: { type: String, required: true },
    name: { type: String, required: true },
    dailyBudget: { type: Number, required: true },
    sourceId: { type: String, required: true },
    objective: { type: String, default: null },
    country: { type: String, default: null },
    audienceId: { type: String, default: null },
    pixelId: { type: String, default: null },
    status: { type: String, enum: ['paused', 'on', 'refused'], required: true },
    networkCampaignId: { type: String, default: null },
    networkGroupId: { type: String, default: null },
    networkAdId: { type: String, default: null },
    note: { type: String, default: null },
    publicationId: { type: String, default: null, index: true },
    endsAt: { type: Date, default: null },
    totalBudget: { type: Number, default: null },
    approval: {
      required: { type: Boolean, default: false },
      approvedBy: { type: String, default: null },
      approvedAt: { type: Date, default: null },
    },
    results: {
      type: new Schema(
        {
          impressions: { type: Number, default: 0 },
          clicks: { type: Number, default: 0 },
          spend: { type: Number, default: 0 },
          reach: { type: Number, default: null },
          syncedAt: { type: Date, default: null },
          error: { type: String, default: null },
        },
        { _id: false }
      ),
      default: null,
    },
    createdBy: { type: String, required: true },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

export const AdCampaignModel = mongoose.model<IAdCampaignDocument>('ad_campaign', AdCampaignSchema);
