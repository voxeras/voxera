import { Schema, model, type Document } from 'mongoose';
import type { IntegrationConnection } from '@voxera/types';

export interface IntegrationDocument extends Omit<IntegrationConnection, '_id'>, Document {}

const integrationSchema = new Schema<IntegrationDocument>(
  {
    organizationId: { type: String, required: true, index: true },
    workspaceId: { type: String, required: true, index: true },
    integrationId: { type: String, required: true },
    name: { type: String, required: true },
    category: {
      type: String,
      enum: ['crm', 'analytics', 'messaging', 'storage', 'ai'],
      required: true,
    },
    enabled: { type: Boolean, default: true },
    config: { type: Schema.Types.Mixed, default: {} },
    credentialsEncrypted: String,
    deletedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    collection: 'integrations',
  }
);

integrationSchema.index({ organizationId: 1, workspaceId: 1, integrationId: 1 }, { unique: true });

export const IntegrationModel = model<IntegrationDocument>('Integration', integrationSchema);
