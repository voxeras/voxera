import mongoose, { Schema, Document } from 'mongoose';
import type {
  PublicationAttempt,
  PublishAttemptStatus,
} from '@voxera/types';

export interface IPublicationAttemptDocument
  extends Document,
    Omit<PublicationAttempt, '_id'> {}

const ExecutionPlanStepSchema = new Schema(
  {
    step: { type: String, required: true },
    status: {
      type: String,
      enum: ['pending', 'processing', 'completed', 'failed', 'skipped'],
      default: 'pending',
    },
    providerStepId: { type: String, default: null },
    error: { type: String, default: null },
  },
  { _id: false }
);

const PublicationAttemptSchema = new Schema<IPublicationAttemptDocument>(
  {
    organizationId: { type: String, required: true, ref: 'organization', index: true },
    workspaceId: { type: String, required: true, ref: 'workspace', index: true },
    publicationId: { type: String, required: true, ref: 'publication', index: true },
    contentItemId: { type: String, required: true, ref: 'content_item' },
    contentVersion: { type: Number, required: true },
    socialProviderAccountId: {
      type: String,
      required: true,
      ref: 'social_provider_account',
      index: true,
    },
    provider: {
      type: String,
      required: true,
    } as any,
    attemptNumber: { type: Number, required: true },
    idempotencyKey: { type: String, required: true, unique: true, index: true },
    status: {
      type: String,
      enum: [
        'queued',
        'claimed',
        'processing',
        'provider_accepted',
        'published',
        'failed',
        'retry_scheduled',
        'cancelled',
        'unknown',
        'partial_success',
      ] as PublishAttemptStatus[],
      default: 'queued',
      index: true,
    },
    queuedAt: { type: Date, default: Date.now },
    startedAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
    failedAt: { type: Date, default: null },
    providerRequestMetadata: { type: Schema.Types.Mixed, default: {} },
    providerResponseMetadata: { type: Schema.Types.Mixed, default: {} },
    providerPublicationId: { type: String, default: null },
    providerPublicationUrl: { type: String, default: null },
    errorCode: { type: String, default: null },
    errorMessage: { type: String, default: null },
    errorCategory: {
      type: String,
      enum: [
        'transient',
        'rate_limited',
        'credential',
        'validation',
        'provider_rejected',
        'media',
        'network_uncertain',
        'permanent',
        'internal',
        null,
      ] as any,
      default: null,
    },
    retryCount: { type: Number, default: 0 },
    correlationId: { type: String, default: null },
    causationId: { type: String, default: null },
    executionPlan: { type: [ExecutionPlanStepSchema], default: [] },
  },
  {
    timestamps: true,
  }
);

PublicationAttemptSchema.index({ publicationId: 1, attemptNumber: 1 });
PublicationAttemptSchema.index({ status: 1, queuedAt: 1 });
PublicationAttemptSchema.index({ organizationId: 1, workspaceId: 1, createdAt: -1 });

export const PublicationAttemptModel = mongoose.model<IPublicationAttemptDocument>(
  'publication_attempt',
  PublicationAttemptSchema
);
