import mongoose, { Schema, Document } from 'mongoose';

/**
 * A data-deletion or deauthorization request a social platform sent us on a
 * person's behalf (e.g. someone removing Voxera from their Facebook settings).
 * The confirmation code is what we hand back so the person can check status.
 */
export interface IPlatformDataRequestDocument extends Document {
  confirmationCode: string;
  platform: 'meta';
  kind: 'deletion' | 'deauthorize';
  providerUserId: string;
  status: 'received' | 'completed' | 'no_data';
  accountsAffected: number;
  completedAt?: Date;
  createdAt: Date;
}

const PlatformDataRequestSchema = new Schema<IPlatformDataRequestDocument>(
  {
    confirmationCode: { type: String, required: true, unique: true },
    platform: { type: String, enum: ['meta'], required: true },
    kind: { type: String, enum: ['deletion', 'deauthorize'], required: true },
    providerUserId: { type: String, required: true, index: true },
    status: { type: String, enum: ['received', 'completed', 'no_data'], default: 'received' },
    accountsAffected: { type: Number, default: 0 },
    completedAt: { type: Date },
  },
  { timestamps: { createdAt: true, updatedAt: false }, collection: 'platform_data_requests' }
);

export const PlatformDataRequestModel = mongoose.model<IPlatformDataRequestDocument>('PlatformDataRequest', PlatformDataRequestSchema);
