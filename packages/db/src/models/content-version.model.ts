import mongoose, { Schema, Document } from 'mongoose';
import type { ContentVersion } from '@voxera/types';

export interface IContentVersionDocument
  extends Document,
    Omit<ContentVersion, '_id'> {}

const ContentVersionSchema = new Schema<IContentVersionDocument>(
  {
    contentItemId: { type: String, required: true, ref: 'content_item', index: true },
    organizationId: { type: String, required: true, ref: 'organization' },
    workspaceId: { type: String, required: true, ref: 'workspace' },
    version: { type: Number, required: true },
    snapshot: { type: Schema.Types.Mixed, required: true },
    changedBy: { type: String, required: true, ref: 'user' },
    changeReason: { type: String, default: null },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
);

ContentVersionSchema.index({ contentItemId: 1, version: 1 }, { unique: true });
ContentVersionSchema.index({ contentItemId: 1, createdAt: -1 });
ContentVersionSchema.index({ organizationId: 1, workspaceId: 1 });

export const ContentVersionModel = mongoose.model<IContentVersionDocument>(
  'content_version',
  ContentVersionSchema
);
