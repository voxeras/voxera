import mongoose, { Schema, Document } from 'mongoose';
import type { SocialConnectionSession } from '@voxera/types';

export interface ISocialConnectionSessionDocument
  extends Document,
    Omit<SocialConnectionSession, '_id'> {}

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

const SocialConnectionSessionSchema = new Schema<ISocialConnectionSessionDocument>(
  {
    organizationId: { type: String, required: true, ref: 'organization' },
    userId: { type: String, required: true, ref: 'user' },
    provider: {
      type: String,
      required: true,
      index: true,
    } as any,
    encryptedTempCredentials: { type: EncryptedFieldSchema, required: true },
    discoveredAccounts: { type: Schema.Types.Mixed, default: [] },
    requestedWorkspaceIds: { type: [String], default: [] },
    status: {
      type: String,
      enum: ['pending', 'consumed', 'expired'],
      default: 'pending',
      index: true,
    },
    expiresAt: { type: Date, required: true },
    consumedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
  }
);

SocialConnectionSessionSchema.index({ userId: 1, organizationId: 1 });
SocialConnectionSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 86400 });

export const SocialConnectionSessionModel = mongoose.model<ISocialConnectionSessionDocument>(
  'social_connection_session',
  SocialConnectionSessionSchema
);
