import { Schema, model, type Document } from 'mongoose';
import type { ApiKeyDocument } from '@voxera/types';

export interface ApiKeyModelDocument extends Omit<ApiKeyDocument, '_id'>, Document {}

const apiKeySchema = new Schema<ApiKeyModelDocument>(
  {
    organizationId: { type: String, required: true, index: true },
    name: { type: String, required: true },
    keyPrefix: { type: String, required: true },
    hashedSecret: { type: String, required: true },
    scopes: { type: [String], required: true },
    lastUsedAt: { type: Date, default: null },
    expiresAt: { type: Date, default: null },
    revokedAt: { type: Date, default: null },
    createdBy: { type: String, required: true },
    deletedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    collection: 'api_keys',
  }
);

apiKeySchema.index({ organizationId: 1, keyPrefix: 1 });

export const ApiKeyModel = model<ApiKeyModelDocument>('ApiKey', apiKeySchema);
