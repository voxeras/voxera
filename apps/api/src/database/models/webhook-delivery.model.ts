import { Schema, model, type Document } from 'mongoose';
import type { WebhookDeliveryDocument } from '@voxera/types';

export interface WebhookDeliveryModelDocument extends Omit<WebhookDeliveryDocument, '_id'>, Document {}

const webhookDeliverySchema = new Schema<WebhookDeliveryModelDocument>(
  {
    organizationId: { type: String, required: true, index: true },
    endpointId: { type: String, required: true, index: true },
    eventId: { type: String, required: true },
    eventType: { type: String, required: true },
    payload: { type: Schema.Types.Mixed, required: true },
    attemptNumber: { type: Number, required: true },
    statusCode: Number,
    responseBody: String,
    error: String,
    status: { type: String, enum: ['success', 'failed', 'retrying'], required: true },
    nextRetryAt: { type: Date, default: null },
    deletedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    collection: 'webhook_deliveries',
  }
);

export const WebhookDeliveryModel = model<WebhookDeliveryModelDocument>(
  'WebhookDelivery',
  webhookDeliverySchema
);
