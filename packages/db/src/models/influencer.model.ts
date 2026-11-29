import mongoose, { Schema, Document } from 'mongoose';

export const INFLUENCER_STAGES = ['prospect', 'contacted', 'negotiating', 'active', 'past', 'declined'] as const;
export type InfluencerStage = (typeof INFLUENCER_STAGES)[number];

/** A creator the team works with or wants to. Lightweight CRM record, per workspace. */
export interface IInfluencerDocument extends Document {
  organizationId: string;
  workspaceId: string;
  name: string;
  email?: string;
  country?: string;
  handles: Array<{ provider: string; handle: string; url?: string; followers?: number }>;
  niches: string[];
  stage: InfluencerStage;
  rate?: { amount: number; currency: string; per: string };
  notes?: string;
  ownerUserId?: string;
  /** Set when the creator was added from discovery: links back to the data vendor's profile. */
  discovery?: {
    provider: string;
    network: string;
    externalId: string;
    engagementRate: number | null;
    credibility: number | null;
    topCountries: Array<{ code: string; share: number }>;
    refreshedAt: Date;
  } | null;
  createdAt: Date;
  updatedAt: Date;
}

const InfluencerSchema = new Schema<IInfluencerDocument>(
  {
    organizationId: { type: String, required: true, index: true },
    workspaceId: { type: String, required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, lowercase: true, trim: true },
    country: { type: String, uppercase: true, maxlength: 2 },
    handles: [{ _id: false, provider: { type: String, required: true }, handle: { type: String, required: true, trim: true }, url: String, followers: { type: Number, min: 0 } }],
    niches: { type: [String], default: [] },
    stage: { type: String, enum: INFLUENCER_STAGES as unknown as string[], default: 'prospect', index: true },
    rate: { _id: false, amount: Number, currency: { type: String, default: 'USD' }, per: { type: String, default: 'post' } },
    notes: { type: String, maxlength: 5000 },
    ownerUserId: { type: String },
    discovery: { type: Schema.Types.Mixed, default: null },
  },
  { timestamps: true, collection: 'influencers' }
);

InfluencerSchema.index({ workspaceId: 1, name: 1 });
InfluencerSchema.index({ workspaceId: 1, 'discovery.network': 1, 'discovery.externalId': 1 });

export const InfluencerModel = mongoose.model<IInfluencerDocument>('Influencer', InfluencerSchema);
