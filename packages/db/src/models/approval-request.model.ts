import mongoose, { Schema, Document } from 'mongoose';
import type { ApprovalRequest, ApprovalRequestStatus } from '@voxera/types';

export interface IApprovalRequestDocument
  extends Document,
    Omit<ApprovalRequest, '_id'> {}

const ApprovalRequestSchema = new Schema<IApprovalRequestDocument>(
  {
    organizationId: { type: String, required: true, ref: 'organization', index: true },
    workspaceId: { type: String, required: true, ref: 'workspace', index: true },
    contentItemId: { type: String, required: true, ref: 'content_item', index: true },
    contentVersion: { type: Number, required: true },
    workflowId: { type: String, required: true, ref: 'approval_workflow', index: true },
    status: {
      type: String,
      enum: [
        'pending',
        'approved',
        'rejected',
        'changes_requested',
        'cancelled',
        'superseded',
      ] as ApprovalRequestStatus[],
      default: 'pending',
      index: true,
    },
    requestedBy: { type: String, required: true, ref: 'user', index: true },
    requestedAt: { type: Date, default: Date.now },
    completedAt: { type: Date, default: null },
    currentStepSequence: { type: Number, default: 1 },
    clientLinkJti: { type: String, default: null },
    clientLinkExpiresAt: { type: Date, default: null },
    lastRemindedAt: { type: Date, default: null },
    deletedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
  }
);

ApprovalRequestSchema.index({ organizationId: 1, workspaceId: 1, status: 1 });
ApprovalRequestSchema.index({ contentItemId: 1, contentVersion: 1 });
ApprovalRequestSchema.index({ status: 1, requestedAt: -1 });

export const ApprovalRequestModel = mongoose.model<IApprovalRequestDocument>(
  'approval_request',
  ApprovalRequestSchema
);
