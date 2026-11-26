import mongoose, { Schema, Document } from 'mongoose';

export interface IOauthConnectionDocument extends Document {
  organizationId: string;
  workspaceId: string;
  provider: 'canva' | 'snapchat' | 'dropbox' | 'shopify';
  externalAccountId: string | null;
  credentialsEncrypted: string;
  metadata: Record<string, unknown>;
  createdBy: string;
  deletedAt: Date | null;
}

const OauthConnectionSchema = new Schema<IOauthConnectionDocument>(
  {
    organizationId: { type: String, required: true, index: true },
    workspaceId: { type: String, required: true, index: true },
    provider: { type: String, enum: ['canva', 'snapchat', 'dropbox', 'shopify'], required: true },
    externalAccountId: { type: String, default: null },
    credentialsEncrypted: { type: String, required: true },
    metadata: { type: Schema.Types.Mixed, default: {} },
    createdBy: { type: String, required: true },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true, collection: 'oauth_connections' }
);

OauthConnectionSchema.index({ organizationId: 1, workspaceId: 1, provider: 1 }, { unique: true });

export const OauthConnectionModel = mongoose.model<IOauthConnectionDocument>(
  'oauth_connection',
  OauthConnectionSchema
);
