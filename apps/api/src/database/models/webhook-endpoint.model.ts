import { Schema, model, type Document } from 'mongoose';
import type { WebhookEndpointDocument } from '@voxera/types';

export interface WebhookEndpointModelDocument extends Omit<WebhookEndpointDocument, '_id'>, Document {}

const webhookEndpointSchema = new Schema<WebhookEndpointModelDocument>(
  {
    organizationId: { type: String, required: true, index: true },
    url: { type: String, required: true },
    description: String,
    subscribedEvents: { type: [String], required: true },
    secretEncrypted: { type: String, required: true },
    enabled: { type: Boolean, default: true },
    failureCount: { type: Number, default: 0 },
    deletedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    collection: 'webhook_endpoints',
  }
);

export const WebhookEndpointModel = model<WebhookEndpointModelDocument>(
  'WebhookEndpoint',
  webhookEndpointSchema
);
