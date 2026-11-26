import mongoose, { Schema, Document } from 'mongoose';
import { ScimProvisioningToken } from '@voxera/types';

export interface ScimProvisioningTokenDocument
  extends Omit<ScimProvisioningToken, '_id' | 'createdAt' | 'updatedAt'>,
    Document {}

const ScimProvisioningTokenSchema = new Schema<ScimProvisioningTokenDocument>(
  {
    organizationId: {
      type: String,
      required: true,
      index: true,
    },
    tokenHash: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
    },
    status: {
      type: String,
      enum: ['active', 'revoked', 'expired'],
      default: 'active',
      index: true,
    },
    createdBy: {
      type: String,
      required: true,
    },
    expiresAt: {
      type: Date,
    },
    lastUsedAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
    collection: 'scim_provisioning_tokens',
  }
);

ScimProvisioningTokenSchema.index({ organizationId: 1, status: 1 });

export const ScimProvisioningTokenModel =
  mongoose.models.ScimProvisioningToken ||
  mongoose.model<ScimProvisioningTokenDocument>(
    'ScimProvisioningToken',
    ScimProvisioningTokenSchema
  );
