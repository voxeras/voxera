import mongoose, { Schema, Document } from 'mongoose';
import type {
  ApprovalWorkflow,
  WorkflowStatus,
  ApprovalStepMode,
  ApprovalActorType,
} from '@voxera/types';

export interface IApprovalWorkflowDocument
  extends Document,
    Omit<ApprovalWorkflow, '_id'> {}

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

const WorkflowStepConfigSchema = new Schema(
  {
    sequence: { type: Number, required: true },
    name: { type: String, required: true },
    mode: {
      type: String,
      enum: ['sequential', 'parallel'] as ApprovalStepMode[],
      default: 'sequential',
    },
    assignedActors: { type: [ActorDefinitionSchema], default: [] },
    requiredApprovals: { type: Number, default: 1 },
  },
  { _id: false }
);

const ApprovalWorkflowSchema = new Schema<IApprovalWorkflowDocument>(
  {
    organizationId: { type: String, required: true, ref: 'organization', index: true },
    workspaceId: { type: String, default: null, ref: 'workspace', index: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, default: null },
    status: {
      type: String,
      enum: ['active', 'inactive', 'archived'] as WorkflowStatus[],
      default: 'active',
      index: true,
    },
    appliesTo: {
      contentTypes: { type: [String], default: [] },
      workspaceIds: { type: [String], default: [] },
    },
    steps: { type: [WorkflowStepConfigSchema], default: [] },
    createdBy: { type: String, required: true, ref: 'user' },
    deletedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
  }
);

ApprovalWorkflowSchema.index({ organizationId: 1, workspaceId: 1, status: 1 });
ApprovalWorkflowSchema.index({ organizationId: 1, deletedAt: 1 });

export const ApprovalWorkflowModel = mongoose.model<IApprovalWorkflowDocument>(
  'approval_workflow',
  ApprovalWorkflowSchema
);
