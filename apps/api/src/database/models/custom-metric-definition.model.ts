import mongoose, { Schema, Document } from 'mongoose';
import { CustomMetricDefinition } from '@voxera/types';

export interface CustomMetricDefinitionDocument
  extends Omit<CustomMetricDefinition, '_id' | 'createdAt' | 'updatedAt'>,
    Document {}

const CustomMetricDefinitionSchema = new Schema<CustomMetricDefinitionDocument>(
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
    key: {
      type: String,
      required: true,
    },
    description: {
      type: String,
    },
    formula: {
      type: String,
      required: true,
    },
    format: {
      type: String,
      enum: ['percentage', 'number', 'currency'],
      default: 'number',
    },
    createdBy: {
      type: String,
      required: true,
    },
  },
  {
    timestamps: true,
    collection: 'custom_metric_definitions',
  }
);

CustomMetricDefinitionSchema.index(
  { organizationId: 1, key: 1, deletedAt: 1 },
  { unique: true }
);

export const CustomMetricDefinitionModel =
  mongoose.models.CustomMetricDefinition ||
  mongoose.model<CustomMetricDefinitionDocument>(
    'CustomMetricDefinition',
    CustomMetricDefinitionSchema
  );
