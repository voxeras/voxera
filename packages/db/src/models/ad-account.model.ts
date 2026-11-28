import mongoose, { Schema, Document } from 'mongoose';

export interface IAdAccountDocument extends Document {
  organizationId: string;
  workspaceId: string;
  provider: string;
  externalAccountId: string;
  credentialsEncrypted: string;
  createdBy: string;
  /** Boosts whose total spend is above this need approval by someone other than their creator. 0 = never. */
  approvalThreshold: number;
  deletedAt: Date | null;
}

const AdAccountSchema = new Schema<IAdAccountDocument>(
  {
    organizationId: { type: String, required: true, index: true },
    workspaceId: { type: String, required: true, index: true },
    provider: { type: String, required: true },
    externalAccountId: { type: String, required: true },
    credentialsEncrypted: { type: String, required: true },
    approvalThreshold: { type: Number, default: 0, min: 0 },
    createdBy: { type: String, required: true },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

export const AdAccountModel = mongoose.model<IAdAccountDocument>('ad_account', AdAccountSchema);
