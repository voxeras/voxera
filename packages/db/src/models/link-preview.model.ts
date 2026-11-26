import mongoose, { Schema, Document } from 'mongoose';
import type { LinkPreview } from '@voxera/types';

export interface ILinkPreviewDocument
  extends Document,
    Omit<LinkPreview, '_id'> {}

const LinkPreviewSchema = new Schema<ILinkPreviewDocument>(
  {
    normalizedUrl: { type: String, required: true, unique: true, index: true },
    title: { type: String, default: null },
    description: { type: String, default: null },
    imageUrl: { type: String, default: null },
    siteName: { type: String, default: null },
    metadata: { type: Schema.Types.Mixed, default: {} },
    fetchedAt: { type: Date, default: Date.now },
    expiresAt: { type: Date, required: true, index: true },
  },
  {
    timestamps: true,
  }
);

LinkPreviewSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const LinkPreviewModel = mongoose.model<ILinkPreviewDocument>(
  'link_preview',
  LinkPreviewSchema
);
