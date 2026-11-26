import mongoose, { Schema, Document } from 'mongoose';

export interface IUgcAssetDocument extends Document {
  organizationId: string;
  workspaceId: string;
  matchId: string;
  provider: string;
  authorName: string;
  authorHandle: string;
  followersCount: number;
  content: string;
  url: string | null;
  hasPermission: boolean;
  mediaAssetId: string | null;
  createdBy: string;
  deletedAt: Date | null;
}

const UgcAssetSchema = new Schema<IUgcAssetDocument>(
  {
    organizationId: { type: String, required: true, index: true },
    workspaceId: { type: String, required: true, index: true },
    matchId: { type: String, required: true },
    provider: { type: String, required: true },
    authorName: { type: String, required: true },
    authorHandle: { type: String, required: true },
    followersCount: { type: Number, required: true },
    content: { type: String, required: true },
    url: { type: String, default: null },
    hasPermission: { type: Boolean, default: false },
    mediaAssetId: { type: String, default: null },
    createdBy: { type: String, required: true },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true, collection: 'ugc_assets' }
);

UgcAssetSchema.index({ organizationId: 1, workspaceId: 1, matchId: 1 }, { unique: true });

export const UgcAssetModel = mongoose.model<IUgcAssetDocument>('ugc_asset', UgcAssetSchema);
