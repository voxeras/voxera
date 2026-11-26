import mongoose, { Schema, Document } from 'mongoose';
import type { SocialWebhookEvent } from '@voxera/types';

export interface ISocialWebhookEventDocument
  extends Document,
    Omit<SocialWebhookEvent, '_id'> {}

const SocialWebhookEventSchema = new Schema<ISocialWebhookEventDocument>(
  {
    provider: {
      type: String,
      required: true,
      index: true,
    } as any,
    providerEventId: { type: String, required: true },
    socialProviderAccountId: {
      type: String,
      default: null,
      ref: 'social_provider_account',
      index: true,
    },
    organizationId: { type: String, default: null, ref: 'organization', index: true },
    eventType: { type: String, required: true },
    payload: { type: Schema.Types.Mixed, required: true },
    processingStatus: {
      type: String,
      enum: ['pending', 'processing', 'processed', 'failed', 'ignored'],
      default: 'pending',
      index: true,
    },
    retryCount: { type: Number, default: 0 },
    receivedAt: { type: Date, default: Date.now },
    processedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
  }
);

SocialWebhookEventSchema.index({ provider: 1, providerEventId: 1 });
SocialWebhookEventSchema.index({ processingStatus: 1, receivedAt: 1 });
SocialWebhookEventSchema.index({ receivedAt: 1 }, { expireAfterSeconds: 30 * 86400 });

export const SocialWebhookEventModel = mongoose.model<ISocialWebhookEventDocument>(
  'social_webhook_event',
  SocialWebhookEventSchema
);
