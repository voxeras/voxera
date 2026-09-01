import mongoose, { Schema, Document } from 'mongoose';
import type { ContentItem, ContentItemStatus } from '@voxera/types';

export interface IContentItemDocument
  extends Document,
    Omit<ContentItem, '_id'> {}

const ContentItemSchema = new Schema<IContentItemDocument>(
  {
    organizationId: { type: String, required: true, ref: 'organization', index: true },
    workspaceId: { type: String, required: true, ref: 'workspace', index: true },
    title: { type: String, required: true, trim: true },
    contentType: {
      type: String,
      required: true,
      default: 'post',
      index: true,
    },
    status: {
      type: String,
      enum: [
        'draft',
        'in_review',
        'changes_requested',
        'approved',
        'ready',
        'archived',
        'deleted',
      ] as ContentItemStatus[],
      default: 'draft',
      index: true,
    },
    createdBy: { type: String, required: true, ref: 'user' },
    updatedBy: { type: String, required: true, ref: 'user' },
    currentVersion: { type: Number, required: true, default: 1 },
    campaignId: { type: String, default: null, index: true },
    labels: { type: [String], default: [] },
    tags: { type: [String], default: [] },
    notes: { type: String, default: null },
    metadata: { type: Schema.Types.Mixed, default: {} },
    deletedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
  }
);

ContentItemSchema.index({ organizationId: 1, workspaceId: 1, status: 1, deletedAt: 1 });
ContentItemSchema.index({ organizationId: 1, workspaceId: 1, createdAt: -1 });
ContentItemSchema.index({ createdBy: 1, createdAt: -1 });
ContentItemSchema.index({ organizationId: 1, workspaceId: 1, campaignId: 1 });
ContentItemSchema.index({ organizationId: 1, workspaceId: 1, contentType: 1 });

export const ContentItemModel = mongoose.model<IContentItemDocument>(
  'content_item',
  ContentItemSchema
);
