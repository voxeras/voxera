import mongoose, { Schema, Document } from 'mongoose';
import type {
  SocialProviderAccount,
  CanonicalSocialAccountStatus,
} from '@voxera/types';

export interface ISocialProviderAccountDocument
  extends Document,
    Omit<SocialProviderAccount, '_id'> {}

const SocialProviderAccountSchema = new Schema<ISocialProviderAccountDocument>(
  {
    organizationId: { type: String, required: true, ref: 'organization' },
    provider: {
      type: String,
      required: true,
      index: true,
    } as any,
    providerAccountId: { type: String, required: true, trim: true },
    providerAccountType: { type: String, required: true },
    username: { type: String, required: true, trim: true },
    displayName: { type: String, required: true, trim: true },
    profilePictureUrl: { type: String, default: null },
    profileUrl: { type: String, default: null },
    metadata: { type: Schema.Types.Mixed, default: {} },
    accountPurpose: { type: String, enum: ['workspace', 'advocacy'], default: 'workspace' },
    capabilities: { type: Schema.Types.Mixed, default: {} },
    status: {
      type: String,
      enum: ['pending', 'active', 'expired', 'invalid', 'error', 'disconnected'] as CanonicalSocialAccountStatus[],
      default: 'active',
      index: true,
    },
    connectedAt: { type: Date, default: Date.now },
    disconnectedAt: { type: Date, default: null },
    lastSyncedAt: { type: Date, default: null },
    createdBy: { type: String, required: true, ref: 'user' },
    deletedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
  }
);

// Compound Unique Index: Strict Organization Ownership Rule (provider + providerAccountId)
SocialProviderAccountSchema.index({ provider: 1, providerAccountId: 1 }, { unique: true });
SocialProviderAccountSchema.index({ organizationId: 1, deletedAt: 1 });
SocialProviderAccountSchema.index({ organizationId: 1, provider: 1 });
SocialProviderAccountSchema.index({ organizationId: 1, status: 1 });

export const SocialProviderAccountModel = mongoose.model<ISocialProviderAccountDocument>(
  'social_provider_account',
  SocialProviderAccountSchema
);
