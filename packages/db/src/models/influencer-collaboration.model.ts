import mongoose, { Schema, Document } from 'mongoose';

export const COLLAB_STATUSES = ['briefed', 'accepted', 'content_submitted', 'approved', 'published', 'paid', 'cancelled'] as const;
export type CollabStatus = (typeof COLLAB_STATUSES)[number];

/**
 * One piece of work with a creator: the brief, what they're paid, and how it performed
 * (a tracked link per collaboration, plus an optional promo code).
 */
export interface IInfluencerCollaborationDocument extends Document {
  organizationId: string;
  workspaceId: string;
  influencerId: string;
  campaignId?: string;
  campaignSlug: string;
  title: string;
  brief: { deliverables: string; guidelines?: string; dueDate?: Date };
  status: CollabStatus;
  fee?: { amount: number; currency: string };
  destinationUrl: string;
  linkCode: string;
  trackedUrl: string;
  utm: { source: string; medium: string; campaign: string; content: string };
  promoCode?: string;
  promoRedemptions?: number;
  contentUrls: string[];
  createdAt: Date;
  updatedAt: Date;
}

const InfluencerCollaborationSchema = new Schema<IInfluencerCollaborationDocument>(
  {
    organizationId: { type: String, required: true, index: true },
    workspaceId: { type: String, required: true, index: true },
    influencerId: { type: String, required: true, index: true },
    campaignId: { type: String },
    campaignSlug: { type: String, required: true },
    title: { type: String, required: true, maxlength: 160 },
    brief: { deliverables: { type: String, required: true, maxlength: 4000 }, guidelines: { type: String, maxlength: 8000 }, dueDate: Date },
    status: { type: String, enum: COLLAB_STATUSES as unknown as string[], default: 'briefed', index: true },
    fee: { _id: false, amount: Number, currency: { type: String, default: 'USD' } },
    destinationUrl: { type: String, required: true },
    linkCode: { type: String, required: true },
    trackedUrl: { type: String, required: true },
    utm: { source: String, medium: String, campaign: String, content: String },
    promoCode: { type: String, maxlength: 40 },
    promoRedemptions: { type: Number, min: 0 },
    contentUrls: { type: [String], default: [] },
  },
  { timestamps: true, collection: 'influencer_collaborations' }
);

export const InfluencerCollaborationModel = mongoose.model<IInfluencerCollaborationDocument>('InfluencerCollaboration', InfluencerCollaborationSchema);
