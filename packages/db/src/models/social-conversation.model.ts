import { Schema, model, type Document } from 'mongoose';
import type { SocialConversation } from '@voxera/types';

export interface SocialConversationDocument extends Omit<SocialConversation, '_id'>, Document {}

const socialConversationSchema = new Schema<SocialConversationDocument>(
  {
    organizationId: { type: String, required: true, index: true },
    workspaceId: { type: String, required: true, index: true },
    socialProviderAccountId: { type: String, required: true, index: true },
    provider: { type: String, required: true },
    providerConversationId: { type: String, required: true },
    customer: {
      id: { type: String, required: true },
      name: { type: String, required: true },
      handle: { type: String, required: true },
      avatarUrl: String,
      email: String,
      tags: { type: [String], default: [] },
      notes: { type: [String], default: [] },
    },
    lastMessageText: { type: String, required: true },
    lastMessageAt: { type: Date, required: true, index: true },
    status: { type: String, enum: ['open', 'pending', 'resolved', 'closed'], default: 'open', index: true },
    priority: { type: String, enum: ['low', 'normal', 'high', 'urgent'], default: 'normal', index: true },
    assignedToUserId: { type: String, default: null, index: true },
    internalNotes: { type: String, default: '' },
    dueAt: { type: Date, default: null },
    dueRemindedAt: { type: Date, default: null },
    replyingUserId: { type: String, default: null },
    replyingUserName: { type: String, default: null },
    replyingAt: { type: Date, default: null },
    unreadCount: { type: Number, default: 0 },
    // Reply-time target: when the oldest unanswered customer message must be answered by.
    slaDueAt: { type: Date, default: null, index: true },
    slaBreachedAt: { type: Date, default: null },
    lastRespondedAt: { type: Date, default: null },
    // Last automated away message, so it's sent at most once per 12 hours.
    awayRepliedAt: { type: Date, default: null },
    metadata: { type: Schema.Types.Mixed, default: {} },
    deletedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    collection: 'social_conversations',
  }
);

socialConversationSchema.index(
  { organizationId: 1, provider: 1, providerConversationId: 1 },
  { unique: true }
);

export const SocialConversationModel = model<SocialConversationDocument>(
  'SocialConversation',
  socialConversationSchema
);
