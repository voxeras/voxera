import mongoose, { Schema, Document } from 'mongoose';
import type {
  ApprovalStep,
  ApprovalStepStatus,
  ApprovalStepMode,
  ApprovalActorType,
} from '@voxera/types';

export interface IApprovalStepDocument
  extends Document,
    Omit<ApprovalStep, '_id'> {}

const ActorDefinitionSchema = new Schema(
  {
    type: {
      type: String,
      enum: ['user', 'org_role', 'workspace_role'] as ApprovalActorType[],
      required: true,
    },
    id: { type: String, required: true },
  },
  { _id: false }
);

const ApprovalStepSchema = new Schema<IApprovalStepDocument>(
  {
    approvalRequestId: { type: String, required: true, ref: 'approval_request', index: true },
    organizationId: { type: String, required: true, ref: 'organization' },
    workspaceId: { type: String, required: true, ref: 'workspace' },
    sequence: { type: Number, required: true },
    name: { type: String, required: true },
    mode: {
      type: String,
      enum: ['sequential', 'parallel'] as ApprovalStepMode[],
      default: 'sequential',
    },
    requiredApprovals: { type: Number, default: 1 },
    status: {
      type: String,
      enum: [
        'pending',
        'in_progress',
        'approved',
        'rejected',
        'changes_requested',
        'skipped',
      ] as ApprovalStepStatus[],
      default: 'pending',
      index: true,
    },
    assignedActors: { type: [ActorDefinitionSchema], default: [] },
    startedAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
  }
);

ApprovalStepSchema.index({ approvalRequestId: 1, sequence: 1 }, { unique: true });
ApprovalStepSchema.index({ organizationId: 1, workspaceId: 1, status: 1 });

export const ApprovalStepModel = mongoose.model<IApprovalStepDocument>(
  'approval_step',
  ApprovalStepSchema
);
