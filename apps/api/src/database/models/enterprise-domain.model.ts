import mongoose, { Schema, Document } from 'mongoose';
import { EnterpriseDomain } from '@voxera/types';

export interface EnterpriseDomainDocument
  extends Omit<EnterpriseDomain, '_id' | 'createdAt' | 'updatedAt'>,
    Document {}

const EnterpriseDomainSchema = new Schema<EnterpriseDomainDocument>(
  {
    organizationId: {
      type: String,
      required: true,
      index: true,
    },
    domain: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
      index: true,
    },
    verificationMethod: {
      type: String,
      enum: ['dns_txt', 'email', 'manual'],
      default: 'dns_txt',
    },
    verificationTokenHash: {
      type: String,
      required: true,
    },
    verifiedAt: {
      type: Date,
    },
    status: {
      type: String,
      enum: ['pending', 'verified', 'failed', 'revoked'],
      default: 'pending',
      index: true,
    },
  },
  {
    timestamps: true,
    collection: 'enterprise_domains',
  }
);

EnterpriseDomainSchema.index({ organizationId: 1, status: 1 });

export const EnterpriseDomainModel =
  mongoose.models.EnterpriseDomain ||
  mongoose.model<EnterpriseDomainDocument>('EnterpriseDomain', EnterpriseDomainSchema);
