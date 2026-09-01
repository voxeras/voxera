import mongoose, { Schema, Document } from 'mongoose';
import type { MediaUploadSession, MediaUploadSessionStatus } from '@voxera/types';

export interface IMediaUploadSessionDocument
  extends Document,
    Omit<MediaUploadSession, '_id'> {}

const MediaUploadSessionSchema = new Schema<IMediaUploadSessionDocument>(
  {
    organizationId: { type: String, required: true, ref: 'organization', index: true },
    workspaceId: { type: String, required: true, ref: 'workspace', index: true },
    userId: { type: String, required: true, ref: 'user', index: true },
    storageKey: { type: String, required: true },
    originalFilename: { type: String, required: true },
    mimeType: { type: String, required: true },
    expectedSizeBytes: { type: Number, required: true },
    checksum: { type: String, default: null },
    status: {
      type: String,
      enum: ['pending', 'completed', 'expired', 'aborted'] as MediaUploadSessionStatus[],
      default: 'pending',
      index: true,
    },
    presignedUploadUrl: { type: String, required: true },
    uploadHeaders: { type: Schema.Types.Mixed, default: {} },
    expiresAt: { type: Date, required: true },
    completedAt: { type: Date, default: null },
    mediaAssetId: { type: String, default: null, ref: 'media_asset' },
    deletedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
  }
);

MediaUploadSessionSchema.index({ organizationId: 1, workspaceId: 1, status: 1 });
MediaUploadSessionSchema.index({ userId: 1, organizationId: 1 });
MediaUploadSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 86400 });

export const MediaUploadSessionModel = mongoose.model<IMediaUploadSessionDocument>(
  'media_upload_session',
  MediaUploadSessionSchema
);
