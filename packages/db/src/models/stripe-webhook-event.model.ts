import { Schema, model, Document } from 'mongoose';

export interface IStripeWebhookEvent extends Document {
  eventId: string;
  type: string;
  processed: boolean;
  processedAt?: Date;
  error?: string;
  createdAt: Date;
}

const StripeWebhookEventSchema = new Schema<IStripeWebhookEvent>(
  {
    eventId: { type: String, required: true },
    type: { type: String, required: true },
    processed: { type: Boolean, required: true, default: false },
    processedAt: { type: Date },
    error: { type: String },
  },
  { timestamps: true }
);

StripeWebhookEventSchema.index({ eventId: 1 }, { unique: true });
StripeWebhookEventSchema.index({ processed: 1, createdAt: -1 });

export const StripeWebhookEventModel = model<IStripeWebhookEvent>(
  'StripeWebhookEvent',
  StripeWebhookEventSchema,
  'stripe_webhook_events'
);
