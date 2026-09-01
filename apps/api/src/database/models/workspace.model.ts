import mongoose, { Schema, Document } from 'mongoose';
import type { Workspace } from '@voxera/types';

export interface IWorkspaceDocument extends Document, Omit<Workspace, '_id'> {}

const WorkspaceSchema = new Schema<IWorkspaceDocument>(
  {
    organizationId: { type: String, required: true, ref: 'organization' },
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, lowercase: true, trim: true },
    description: { type: String, default: null },
    color: { type: String, default: null },
    settings: {
      timezone: { type: String, default: 'UTC' },
      defaultApprovalWorkflowId: { type: String, default: null },
    },
    createdBy: { type: String, required: true, ref: 'user' },
    deletedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
  }
);

WorkspaceSchema.index({ organizationId: 1, slug: 1, deletedAt: 1 });
WorkspaceSchema.index({ organizationId: 1, deletedAt: 1 });

export const WorkspaceModel = mongoose.model<IWorkspaceDocument>('workspace', WorkspaceSchema);
