import mongoose, { Schema, Document } from 'mongoose';
import type { WorkspaceMembership, WorkspaceRole } from '@voxera/types';

export interface IWorkspaceMembershipDocument
  extends Document,
    Omit<WorkspaceMembership, '_id'> {}

const WorkspaceMembershipSchema = new Schema<IWorkspaceMembershipDocument>(
  {
    userId: { type: String, required: true, ref: 'user' },
    organizationId: { type: String, required: true, ref: 'organization' },
    workspaceId: { type: String, required: true, ref: 'workspace' },
    workspaceRole: {
      type: String,
      enum: ['manager', 'editor', 'contributor', 'analyst', 'viewer'] as WorkspaceRole[],
      default: 'viewer',
    },
    customRoleId: { type: String, default: null },
  },
  {
    timestamps: true,
  }
);

WorkspaceMembershipSchema.index({ workspaceId: 1, userId: 1 }, { unique: true });
WorkspaceMembershipSchema.index({ organizationId: 1, userId: 1 });
WorkspaceMembershipSchema.index({ userId: 1 });

export const WorkspaceMembershipModel = mongoose.model<IWorkspaceMembershipDocument>(
  'workspace_membership',
  WorkspaceMembershipSchema
);
