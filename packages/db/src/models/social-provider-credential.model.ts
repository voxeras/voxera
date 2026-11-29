import mongoose, { Schema, Document } from 'mongoose';
import type {
  SocialProviderCredential,
  SocialCredentialType,
  SocialCredentialStatus,
} from '@voxera/types';

export interface ISocialProviderCredentialDocument
  extends Document,
    Omit<SocialProviderCredential, '_id'> {}

const EncryptedFieldSchema = new Schema(
  {
    ciphertext: { type: String, required: true },
    iv: { type: String, required: true },
    authTag: { type: String, required: true },
    algorithm: { type: String, required: true, default: 'aes-256-gcm' },
    keyVersion: { type: Number, required: true, default: 1 },
  },
  { _id: false }
);

const SocialProviderCredentialSchema = new Schema<ISocialProviderCredentialDocument>(
  {
    organizationId: { type: String, required: true, ref: 'organization', index: true },
    socialProviderAccountId: {
      type: String,
      required: true,
      ref: 'social_provider_account',
      index: true,
    },
    provider: {
      type: String,
      required: true,
    } as any,
    credentialType: {
      type: String,
      enum: ['access_token', 'refresh_token', 'page_access_token', 'channel_token', 'user_token'] as SocialCredentialType[],
      default: 'access_token',
    },
    encryptedValue: { type: EncryptedFieldSchema, required: true },
    encryptionKeyVersion: { type: Number, required: true, default: 1 },
    expiresAt: { type: Date, default: null, index: true },
    refreshAfter: { type: Date, default: null, index: true },
    scopes: { type: [String], default: [] },
    tokenMetadata: { type: Schema.Types.Mixed, default: {} },
    status: {
      type: String,
      enum: ['active', 'expired', 'invalid', 'refreshing', 'revoked'] as SocialCredentialStatus[],
      default: 'active',
      index: true,
    },
    lastRefreshedAt: { type: Date, default: null },
    lastValidatedAt: { type: Date, default: null },
    refreshFailureCount: { type: Number, default: 0 },
  },
  {
    timestamps: true,
  }
);

SocialProviderCredentialSchema.index(
  { socialProviderAccountId: 1, credentialType: 1 },
  { unique: true }
);
SocialProviderCredentialSchema.index({ provider: 1, status: 1 });

export const SocialProviderCredentialModel = mongoose.model<ISocialProviderCredentialDocument>(
  'social_provider_credential',
  SocialProviderCredentialSchema
);
