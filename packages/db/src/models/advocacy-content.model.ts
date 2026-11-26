import mongoose, { Schema, Document } from 'mongoose';

export interface IAdvocacyContentDocument extends Document {
  organizationId: string;
  workspaceId: string;
  title: string;
  text: string;
  mediaAssetIds: string[];
  approved: boolean;
  createdBy: string;
  deletedAt: Date | null;
}

const AdvocacyContentSchema = new Schema<IAdvocacyContentDocument>(
  {
    organizationId: { type: String, required: true, index: true },
    workspaceId: { type: String, required: true, index: true },
    title: { type: String, required: true },
    text: { type: String, required: true },
    mediaAssetIds: { type: [String], default: [] },
    approved: { type: Boolean, default: true },
    createdBy: { type: String, required: true },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true, collection: 'advocacy_content' }
);

export const AdvocacyContentModel = mongoose.model<IAdvocacyContentDocument>(
  'advocacy_content',
  AdvocacyContentSchema
);
