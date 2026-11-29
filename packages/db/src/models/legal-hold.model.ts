import mongoose, { Schema, Document } from 'mongoose';
import { LegalHold } from '@voxera/types';

export interface LegalHoldDocument
  extends Omit<LegalHold, '_id' | 'createdAt' | 'updatedAt'>,
    Document {}

const LegalHoldSchema = new Schema<LegalHoldDocument>(
  {
    organizationId: {
      type: String,
      required: true,
      index: true,
    },
    deletedAt: {
      type: Date,
      default: null,
      index: true,
    },
    name: {
      type: String,
      required: true,
    },
    description: {
      type: String,
    },
    scope: {
      users: [{ type: String }],
      workspaces: [{ type: String }],
      contentIds: [{ type: String }],
      dataTypes: [{ type: String }],
    },
    status: {
      type: String,
      enum: ['active', 'released'],
      default: 'active',
      index: true,
    },
    createdBy: {
      type: String,
      required: true,
    },
    releasedAt: {
      type: Date,
    },
    releasedBy: {
      type: String,
    },
  },
  {
    timestamps: true,
    collection: 'legal_holds',
  }
);

LegalHoldSchema.index({ organizationId: 1, status: 1 });

export const LegalHoldModel =
  mongoose.models.LegalHold ||
  mongoose.model<LegalHoldDocument>('LegalHold', LegalHoldSchema);
