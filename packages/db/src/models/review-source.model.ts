import mongoose, { Schema, Document } from 'mongoose';

/**
 * A review site connected directly, not through a social account: Trustpilot (business unit,
 * with a business-user OAuth token for replies) or Yelp (business id; the API is read-only).
 */
export interface IReviewSourceDocument extends Document {
  organizationId: string;
  workspaceId: string;
  provider: 'trustpilot' | 'yelp';
  /** Trustpilot business unit id, or Yelp business id/alias. */
  externalId: string;
  name: string;
  url: string | null;
  /** Encrypted JSON: Trustpilot { accessToken, refreshToken, expiresAt }. Yelp uses the server key. */
  credentialsEncrypted: string | null;
  status: 'active' | 'needs_reconnect';
  lastSyncedAt: Date | null;
  lastError: string | null;
  createdBy: string;
  deletedAt: Date | null;
}

const ReviewSourceSchema = new Schema<IReviewSourceDocument>(
  {
    organizationId: { type: String, required: true, index: true },
    workspaceId: { type: String, required: true, index: true },
    provider: { type: String, enum: ['trustpilot', 'yelp'], required: true },
    externalId: { type: String, required: true },
    name: { type: String, required: true },
    url: { type: String, default: null },
    credentialsEncrypted: { type: String, default: null },
    status: { type: String, enum: ['active', 'needs_reconnect'], default: 'active' },
    lastSyncedAt: { type: Date, default: null },
    lastError: { type: String, default: null },
    createdBy: { type: String, required: true },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true, collection: 'review_sources' }
);

ReviewSourceSchema.index({ workspaceId: 1, provider: 1, externalId: 1 }, { unique: true });

export const ReviewSourceModel = mongoose.model<IReviewSourceDocument>('ReviewSource', ReviewSourceSchema);
