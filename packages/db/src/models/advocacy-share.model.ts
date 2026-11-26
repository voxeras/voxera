import mongoose, { Schema, Document } from 'mongoose';

export interface IAdvocacyShareDocument extends Document {
  organizationId: string;
  workspaceId: string;
  packId: string;
  userId: string;
  socialProviderAccountId: string;
  publicationId: string | null;
  providerPublicationId: string | null;
  status: 'draft' | 'published' | 'failed';
  note: string | null;
  deletedAt: Date | null;
}

const AdvocacyShareSchema = new Schema<IAdvocacyShareDocument>(
  {
    organizationId: { type: String, required: true, index: true },
    workspaceId: { type: String, required: true, index: true },
    packId: { type: String, required: true, index: true },
    userId: { type: String, required: true, index: true },
    socialProviderAccountId: { type: String, required: true },
    publicationId: { type: String, default: null },
    providerPublicationId: { type: String, default: null },
    status: { type: String, enum: ['draft', 'published', 'failed'], default: 'draft' },
    note: { type: String, default: null },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true, collection: 'advocacy_shares' }
);

export const AdvocacyShareModel = mongoose.model<IAdvocacyShareDocument>('advocacy_share', AdvocacyShareSchema);
