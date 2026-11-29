import mongoose, { Schema, Document } from 'mongoose';
import type { MediaAssetVariant, MediaVariantType } from '@voxera/types';

export interface IMediaAssetVariantDocument
  extends Document,
    Omit<MediaAssetVariant, '_id'> {}

const MediaAssetVariantSchema = new Schema<IMediaAssetVariantDocument>(
  {
    mediaAssetId: { type: String, required: true, ref: 'media_asset', index: true },
    organizationId: { type: String, required: true, ref: 'organization' },
    workspaceId: { type: String, required: true, ref: 'workspace' },
    variantType: {
      type: String,
      enum: ['thumbnail', 'preview', 'optimized', 'provider_specific'] as MediaVariantType[],
      required: true,
    },
    storageKey: { type: String, required: true },
    mimeType: { type: String, required: true },
    width: { type: Number, default: null },
    height: { type: Number, default: null },
    sizeBytes: { type: Number, required: true },
    metadata: { type: Schema.Types.Mixed, default: {} },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
);

MediaAssetVariantSchema.index({ mediaAssetId: 1, variantType: 1 }, { unique: true });
MediaAssetVariantSchema.index({ organizationId: 1, workspaceId: 1 });

export const MediaAssetVariantModel = mongoose.model<IMediaAssetVariantDocument>(
  'media_asset_variant',
  MediaAssetVariantSchema
);
