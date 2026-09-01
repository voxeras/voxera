import mongoose, { Schema, Document } from 'mongoose';
import { DataResidencyPolicy } from '@voxera/types';

export interface DataResidencyPolicyDocument
  extends Omit<DataResidencyPolicy, '_id' | 'createdAt' | 'updatedAt'>,
    Document {}

const DataResidencyPolicySchema = new Schema<DataResidencyPolicyDocument>(
  {
    organizationId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    primaryRegion: {
      type: String,
      required: true,
      default: 'us-east',
    },
    allowedRegions: [{ type: String }],
    failoverRegions: [{ type: String }],
    dataResidencyMode: {
      type: String,
      enum: ['global', 'restricted'],
      default: 'global',
    },
  },
  {
    timestamps: true,
    collection: 'data_residency_policies',
  }
);

export const DataResidencyPolicyModel =
  mongoose.models.DataResidencyPolicy ||
  mongoose.model<DataResidencyPolicyDocument>(
    'DataResidencyPolicy',
    DataResidencyPolicySchema
  );
