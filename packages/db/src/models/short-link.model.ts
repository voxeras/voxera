import mongoose, { Schema, Document } from 'mongoose';

export interface IShortLinkDocument extends Document {
  code: string;
  organizationId: string;
  workspaceId: string | null;
  destination: string;
  clicks: number;
}

const ShortLinkSchema = new Schema<IShortLinkDocument>(
  {
    code: { type: String, required: true, unique: true },
    organizationId: { type: String, required: true, index: true },
    workspaceId: { type: String, default: null },
    destination: { type: String, required: true },
    clicks: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export const ShortLinkModel = mongoose.model<IShortLinkDocument>('short_link', ShortLinkSchema);
