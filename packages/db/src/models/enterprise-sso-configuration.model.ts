import mongoose, { Schema, Document } from 'mongoose';
import { EnterpriseSsoConfiguration, EncryptedField } from '@voxera/types';

export interface IEnterpriseSsoConfigurationDocument
  extends Document,
    Omit<EnterpriseSsoConfiguration, '_id'> {}

export const EncryptedFieldSchema = new Schema<EncryptedField>(
  {
    ciphertext: { type: String, required: true },
    iv: { type: String, required: true },
    authTag: { type: String, required: true },
    algorithm: { type: String, required: true, default: 'aes-256-gcm' },
    keyVersion: { type: Number, required: true, default: 1 },
  },
  { _id: false }
);

const EnterpriseSsoConfigurationSchema = new Schema<IEnterpriseSsoConfigurationDocument>(
  {
    organizationId: { type: String, required: true, unique: true, index: true },
    providerType: {
      type: String,
      enum: ['saml', 'oidc'],
      required: true,
    },
    enabled: { type: Boolean, default: false },
    enforceSso: { type: Boolean, default: false },
    saml: {
      entityId: { type: String },
      ssoUrl: { type: String },
      certificateEncrypted: { type: EncryptedFieldSchema },
      audience: { type: String },
      attributeMapping: {
        email: { type: String, default: 'email' },
        firstName: { type: String, default: 'firstName' },
        lastName: { type: String, default: 'lastName' },
      },
    },
    oidc: {
      issuer: { type: String },
      clientId: { type: String },
      clientSecretEncrypted: { type: EncryptedFieldSchema },
      scopes: [{ type: String }],
    },
  },
  {
    timestamps: true,
    collection: 'enterprise_sso_configurations',
  }
);

export const EnterpriseSsoConfigurationModel =
  mongoose.models.EnterpriseSsoConfiguration ||
  mongoose.model<IEnterpriseSsoConfigurationDocument>(
    'EnterpriseSsoConfiguration',
    EnterpriseSsoConfigurationSchema
  );
