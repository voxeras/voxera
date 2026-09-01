import mongoose, { Schema, Document } from 'mongoose';
import type { SocialAccountConnection } from '@voxera/types';

export interface ISocialAccountConnectionDocument
  extends Document,
    Omit<SocialAccountConnection, '_id'> {}

const SocialAccountConnectionSchema = new Schema<ISocialAccountConnectionDocument>(
  {
    organizationId: { type: String, required: true, ref: 'organization' },
    workspaceId: { type: String, required: true, ref: 'workspace' },
    socialProviderAccountId: {
      type: String,
      required: true,
      ref: 'social_provider_account',
    },
    status: {
      type: String,
      enum: ['active', 'disconnected'],
      default: 'active',
    },
    connectedBy: { type: String, required: true, ref: 'user' },
    connectedAt: { type: Date, default: Date.now },
    disconnectedAt: { type: Date, default: null },
    settings: { type: Schema.Types.Mixed, default: {} },
  },
  {
    timestamps: true,
  }
);

// Compound Unique Index: Workspace + Account Connection
SocialAccountConnectionSchema.index(
  { workspaceId: 1, socialProviderAccountId: 1 },
  { unique: true }
);
SocialAccountConnectionSchema.index({ organizationId: 1, workspaceId: 1 });
SocialAccountConnectionSchema.index({ socialProviderAccountId: 1 });

export const SocialAccountConnectionModel = mongoose.model<ISocialAccountConnectionDocument>(
  'social_account_connection',
  SocialAccountConnectionSchema
);
