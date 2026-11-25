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
      clientViewJti: { type: String, default: null },
      clientViewExpiresAt: { type: Date, default: null },
      queueSlots: {
        type: [{ weekday: { type: Number }, time: { type: String }, paused: { type: Boolean, default: false } }],
        default: [],
      },
      rssFeeds: {
        type: [
          {
            url: { type: String },
            socialProviderAccountId: { type: String },
            paused: { type: Boolean, default: false },
          },
        ],
        default: [],
      },
      rssSeen: { type: [String], default: [] },
      hashtagGroups: {
        type: [{ name: { type: String }, tags: { type: [String], default: [] } }],
        default: [],
      },
      bioLinks: {
        type: [{ title: { type: String }, code: { type: String } }],
        default: [],
      },
      bioText: { type: String, default: '' },
      bioAvatarUrl: { type: String, default: '' },
      bioSocials: {
        type: [{ label: { type: String }, url: { type: String } }],
        default: [],
      },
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
