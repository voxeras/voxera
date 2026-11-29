import mongoose, { Schema, Document } from 'mongoose';
import { EncryptedFieldSchema } from './enterprise-sso-configuration.model';

/** A workspace's read-only link to a Google Analytics 4 property (service-account access). */
export interface IGa4Connection extends Document {
  organizationId: string;
  workspaceId: string;
  propertyId: string;
  clientEmail: string;
  privateKeyEncrypted: { ciphertext: string; iv: string; tag: string; version: number };
  connectedBy: string;
  lastCheckedAt: Date | null;
  lastError: string | null;
  deletedAt: Date | null;
}

const Ga4ConnectionSchema = new Schema<IGa4Connection>(
  {
    organizationId: { type: String, required: true, index: true },
    workspaceId: { type: String, required: true },
    propertyId: { type: String, required: true },
    clientEmail: { type: String, required: true },
    privateKeyEncrypted: { type: EncryptedFieldSchema, required: true },
    connectedBy: { type: String, required: true },
    lastCheckedAt: { type: Date, default: null },
    lastError: { type: String, default: null },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true, collection: 'ga4_connections' }
);

Ga4ConnectionSchema.index({ organizationId: 1, workspaceId: 1 }, { unique: true });

export const Ga4ConnectionModel = mongoose.model<IGa4Connection>('Ga4Connection', Ga4ConnectionSchema);
