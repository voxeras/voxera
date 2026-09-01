import { Schema, model, type Document } from 'mongoose';
import type { SocialMessage } from '@voxera/types';

export interface SocialMessageDocument extends Omit<SocialMessage, '_id'>, Document {}

const socialMessageSchema = new Schema<SocialMessageDocument>(
  {
    organizationId: { type: String, required: true, index: true },
    workspaceId: { type: String, required: true, index: true },
    conversationId: { type: String, required: true, index: true },
    provider: { type: String, required: true },
    providerMessageId: { type: String, required: true },
    direction: { type: String, enum: ['incoming', 'outgoing'], required: true },
    author: {
      id: { type: String, required: true },
      name: { type: String, required: true },
      handle: String,
      avatarUrl: String,
      isAgent: { type: Boolean, default: false },
    },
    content: { type: String, required: true },
    isInternalNote: { type: Boolean, default: false },
    attachments: [
      {
        type: { type: String, enum: ['image', 'video', 'file'] },
        url: { type: String, required: true },
      },
    ],
    sentAt: { type: Date, required: true, index: true },
    deliveryStatus: {
      type: String,
      enum: ['queued', 'sent', 'delivered', 'failed'],
      default: 'delivered',
    },
    deletedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    collection: 'social_messages',
  }
);

socialMessageSchema.index(
  { organizationId: 1, provider: 1, providerMessageId: 1 },
  { unique: true }
);

export const SocialMessageModel = model<SocialMessageDocument>(
  'SocialMessage',
  socialMessageSchema
);
