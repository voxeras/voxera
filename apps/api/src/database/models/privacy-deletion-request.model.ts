import { Schema, model, Document } from 'mongoose';

export type DeletionStatus =
  | 'requested'
  | 'grace_period'
  | 'processing'
  | 'completed'
  | 'cancelled'
  | 'failed';

export interface IPrivacyDeletionRequest extends Document {
  userId: string;
  organizationId: string;
  status: DeletionStatus;
  gracePeriodEndsAt: Date;
  scheduledFor: Date;
  completedAt?: Date;
  cancelledAt?: Date;
  reason?: string;
  error?: string;
  requestedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const PrivacyDeletionRequestSchema = new Schema<IPrivacyDeletionRequest>(
  {
    userId: { type: String, required: true, index: true },
    organizationId: { type: String, required: true, index: true },
    status: {
      type: String,
      enum: ['requested', 'grace_period', 'processing', 'completed', 'cancelled', 'failed'],
      default: 'grace_period',
      index: true,
    },
    gracePeriodEndsAt: { type: Date, required: true },
    scheduledFor: { type: Date, required: true },
    completedAt: { type: Date },
    cancelledAt: { type: Date },
    reason: { type: String },
    error: { type: String },
    requestedAt: { type: Date, default: Date.now },
  },
  { timestamps: true, collection: 'privacy_deletion_requests' }
);

PrivacyDeletionRequestSchema.index({ status: 1, scheduledFor: 1 });
PrivacyDeletionRequestSchema.index({ userId: 1, status: 1 });

export const PrivacyDeletionRequestModel = model<IPrivacyDeletionRequest>(
  'PrivacyDeletionRequest',
  PrivacyDeletionRequestSchema
);
