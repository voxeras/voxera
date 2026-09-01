import mongoose, { Schema, Document } from 'mongoose';
import type { ApprovalAction, ApprovalActionType } from '@voxera/types';

export interface IApprovalActionDocument
  extends Document,
    Omit<ApprovalAction, '_id'> {}

const ApprovalActionSchema = new Schema<IApprovalActionDocument>(
  {
    approvalRequestId: { type: String, required: true, ref: 'approval_request', index: true },
    approvalStepId: { type: String, required: true, ref: 'approval_step', index: true },
    organizationId: { type: String, required: true, ref: 'organization' },
    workspaceId: { type: String, required: true, ref: 'workspace' },
    actorId: { type: String, required: true, ref: 'user', index: true },
    action: {
      type: String,
      enum: ['approved', 'rejected', 'changes_requested', 'cancelled'] as ApprovalActionType[],
      required: true,
    },
    comment: { type: String, default: null },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
);

ApprovalActionSchema.index({ approvalRequestId: 1, createdAt: 1 });
ApprovalActionSchema.index({ approvalStepId: 1, actorId: 1 }, { unique: true });

export const ApprovalActionModel = mongoose.model<IApprovalActionDocument>(
  'approval_action',
  ApprovalActionSchema
);
