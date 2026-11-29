import { Schema, model, type Document } from 'mongoose';
import type { ListeningMatch } from '@voxera/types';

export interface ListeningMatchDocument extends Omit<ListeningMatch, '_id'>, Document {
  sourceVendor?: string | null;
  irrelevantAt?: Date | null;
  irrelevantBy?: string | null;
}

const listeningMatchSchema = new Schema<ListeningMatchDocument>(
  {
    organizationId: { type: String, required: true, index: true },
    workspaceId: { type: String, required: true, index: true },
    queryId: { type: String, required: true, index: true },
    provider: { type: String, required: true },
    providerPostId: { type: String, required: true },
    author: {
      name: { type: String, required: true },
      handle: { type: String, required: true },
      avatarUrl: String,
      followersCount: { type: Number, default: 0 },
      isVerified: { type: Boolean, default: false },
    },
    content: { type: String, required: true },
    url: String,
    sentiment: {
      type: String,
      enum: ['positive', 'neutral', 'negative', 'mixed', 'unknown'],
      default: 'neutral',
      index: true,
    },
    sentimentScore: { type: Number, default: 0 },
    matchedKeywords: { type: [String], default: [] },
    engagement: {
      likes: { type: Number, default: 0 },
      shares: { type: Number, default: 0 },
      replies: { type: Number, default: 0 },
    },
    publishedAt: { type: Date, required: true, index: true },
    /** Paid data vendor that found it (webz, newsapiai, data_partner), for its quality score. */
    sourceVendor: { type: String, default: null },
    /** Someone marked it "not relevant": hidden from the feed and counted against the vendor. */
    irrelevantAt: { type: Date, default: null },
    irrelevantBy: { type: String, default: null },
    deletedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    collection: 'listening_matches',
  }
);

listeningMatchSchema.index(
  { organizationId: 1, provider: 1, providerPostId: 1 },
  { unique: true }
);

export const ListeningMatchModel = model<ListeningMatchDocument>(
  'ListeningMatch',
  listeningMatchSchema
);
