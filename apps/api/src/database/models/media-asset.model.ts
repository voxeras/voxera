import mongoose, { Schema, Document } from 'mongoose';
import type { MediaAsset, MediaType, MediaProcessingStatus } from '@voxera/types';

export interface IMediaAssetDocument
  extends Document,
    Omit<MediaAsset, '_id'> {}

const MediaAssetSchema = new Schema<IMediaAssetDocument>(
  {
    organizationId: { type: String, required: true, ref: 'organization', index: true },
    workspaceId: { type: String, required: true, ref: 'workspace', index: true },
    storageProvider: {
      type: String,
      enum: ['s3', 'minio', 'local'],
      default: 's3',
    },
    storageKey: { type: String, required: true },
    originalFilename: { type: String, required: true, trim: true },
    mimeType: { type: String, required: true, trim: true },
    mediaType: {
      type: String,
      enum: ['image', 'video', 'audio', 'document'] as MediaType[],
      required: true,
      index: true,
    },
    sizeBytes: { type: Number, required: true },
    checksum: { type: String, required: true, index: true },
    width: { type: Number, default: null },
    height: { type: Number, default: null },
    durationSeconds: { type: Number, default: null },
    metadata: { type: Schema.Types.Mixed, default: {} },
    processingStatus: {
      type: String,
      enum: [
        'uploading',
        'uploaded',
        'processing',
        'ready',
        'failed',
        'deleted',
      ] as MediaProcessingStatus[],
      default: 'uploading',
      index: true,
    },
    processingError: { type: String, default: null },
    createdBy: { type: String, required: true, ref: 'user' },
    deletedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
  }
);

MediaAssetSchema.index({ organizationId: 1, workspaceId: 1, deletedAt: 1 });
MediaAssetSchema.index({ organizationId: 1, workspaceId: 1, checksum: 1 });
MediaAssetSchema.index({ organizationId: 1, workspaceId: 1, createdAt: -1 });
MediaAssetSchema.index({ processingStatus: 1 });

export const MediaAssetModel = mongoose.model<IMediaAssetDocument>(
  'media_asset',
  MediaAssetSchema
);
