import mongoose, { Schema, Document } from 'mongoose';

export interface IAdAccountDocument extends Document {
  organizationId: string;
  workspaceId: string;
  provider: string;
  externalAccountId: string;
  credentialsEncrypted: string;
  createdBy: string;
  deletedAt: Date | null;
}

const AdAccountSchema = new Schema<IAdAccountDocument>(
  {
    organizationId: { type: String, required: true, index: true },
    workspaceId: { type: String, required: true, index: true },
    provider: { type: String, required: true },
    externalAccountId: { type: String, required: true },
    credentialsEncrypted: { type: String, required: true },
    createdBy: { type: String, required: true },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

export const AdAccountModel = mongoose.model<IAdAccountDocument>('ad_account', AdAccountSchema);
