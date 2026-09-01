import mongoose, { Schema, Document } from 'mongoose';
import { CompetitorProfile } from '@voxera/types';

export interface CompetitorProfileDocument
  extends Omit<CompetitorProfile, '_id' | 'createdAt' | 'updatedAt'>,
    Document {}

const CompetitorProfileSchema = new Schema<CompetitorProfileDocument>(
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
    provider: {
      type: String,
      required: true,
      index: true,
    },
    externalAccountId: {
      type: String,
      required: true,
    },
    profileUrl: {
      type: String,
    },
    tags: [{ type: String }],
    trackingEnabled: {
      type: Boolean,
      default: true,
      index: true,
    },
    createdBy: {
      type: String,
      required: true,
    },
  },
  {
    timestamps: true,
    collection: 'competitor_profiles',
  }
);

CompetitorProfileSchema.index({ organizationId: 1, provider: 1, externalAccountId: 1 });

export const CompetitorProfileModel =
  mongoose.models.CompetitorProfile ||
  mongoose.model<CompetitorProfileDocument>(
    'CompetitorProfile',
    CompetitorProfileSchema
  );
