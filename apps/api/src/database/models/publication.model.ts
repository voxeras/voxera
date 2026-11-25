import mongoose, { Schema, Document } from 'mongoose';
import type {
  Publication,
  PublicationStatus,
  PublicationTargetType,
  DispatchState,
} from '@voxera/types';

export interface IPublicationDocument
  extends Document,
    Omit<Publication, '_id'> {}

const ThreadItemSchema = new Schema(
  {
    position: { type: Number, required: true },
    text: { type: String, default: '' },
    mediaAssetIds: { type: [String], default: [] },
    providerOptions: { type: Schema.Types.Mixed, default: {} },
  },
  { _id: false }
);

const PublicationContentSchema = new Schema(
  {
    text: { type: String, default: '' },
    hashtags: { type: [String], default: [] },
    linkUrl: { type: String, default: null },
    linkPreviewId: { type: String, default: null, ref: 'link_preview' },
  },
  { _id: false }
);

const ValidationSchema = new Schema(
  {
    isValid: { type: Boolean, default: false },
    validatedAt: { type: Date, default: null },
    errors: { type: Schema.Types.Mixed, default: [] },
    warnings: { type: Schema.Types.Mixed, default: [] },
  },
  { _id: false }
);

const PublicationSchema = new Schema<IPublicationDocument>(
  {
    organizationId: { type: String, required: true, ref: 'organization', index: true },
    workspaceId: { type: String, required: true, ref: 'workspace', index: true },
    contentItemId: { type: String, required: true, ref: 'content_item', index: true },
    socialProviderAccountId: {
      type: String,
      required: true,
      ref: 'social_provider_account',
      index: true,
    },
    provider: {
      type: String,
      required: true,
      index: true,
    } as any,
    targetType: {
      type: String,
      enum: [
        'post',
        'reel',
        'story',
        'thread',
        'carousel',
        'short',
        'pin',
        'video',
        'article',
      ] as PublicationTargetType[],
      default: 'post',
    },
    status: {
      type: String,
      enum: [
        'draft',
        'validating',
        'valid',
        'invalid',
        'pending_approval',
        'changes_requested',
        'approved',
        'ready',
        'scheduled',
        'paused',
        'publishing',
        'published',
        'failed',
        'retrying',
        'cancelled',
        'archived',
      ] as PublicationStatus[],
      default: 'draft',
      index: true,
    },
    content: { type: PublicationContentSchema, default: () => ({}) },
    mediaAssetIds: { type: [String], default: [] },
    thread: { type: [ThreadItemSchema], default: [] },
    providerOptions: { type: Schema.Types.Mixed, default: {} },
    validation: { type: ValidationSchema, default: () => ({ isValid: false, errors: [], warnings: [] }) },
    publicationMetadata: { type: Schema.Types.Mixed, default: {} },
    scheduledAtUtc: { type: Date, default: null, index: true },
    timezone: { type: String, default: null },
    originalLocalDateTime: { type: String, default: null },
    scheduledContentVersion: { type: Number, default: null },
    dispatchState: {
      type: String,
      enum: ['pending', 'claimed', 'queued', 'processing', 'completed', 'failed'] as DispatchState[],
      default: 'pending',
      index: true,
    },
    dispatchClaimedAt: { type: Date, default: null },
    dispatchClaimedBy: { type: String, default: null },
    publishedAt: { type: Date, default: null },
    lastAttemptId: { type: String, default: null },
    retryCount: { type: Number, default: 0 },
    maxRetries: { type: Number, default: 3 },
    providerPublicationId: { type: String, default: null },
    providerPublicationUrl: { type: String, default: null },
    createdBy: { type: String, required: true, ref: 'user' },
    updatedBy: { type: String, required: true, ref: 'user' },
    deletedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
  }
);

PublicationSchema.index({ contentItemId: 1, deletedAt: 1 });
PublicationSchema.index({ organizationId: 1, workspaceId: 1, status: 1 });
PublicationSchema.index({ socialProviderAccountId: 1, status: 1 });
PublicationSchema.index({ provider: 1, status: 1 });
PublicationSchema.index({ organizationId: 1, workspaceId: 1, createdAt: -1 });
PublicationSchema.index({ status: 1, scheduledAtUtc: 1, dispatchState: 1 });
PublicationSchema.index({ organizationId: 1, workspaceId: 1, scheduledAtUtc: 1 });

export const PublicationModel = mongoose.model<IPublicationDocument>(
  'publication',
  PublicationSchema
);
