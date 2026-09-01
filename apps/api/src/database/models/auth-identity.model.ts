import mongoose, { Schema, Document } from 'mongoose';
import type { AuthIdentity, AuthProviderType } from '@voxera/types';

export interface IAuthIdentityDocument extends Document, Omit<AuthIdentity, '_id'> {}

const AuthIdentitySchema = new Schema<IAuthIdentityDocument>(
  {
    userId: { type: String, required: true, ref: 'user' },
    provider: {
      type: String,
      required: true,
      enum: ['local', 'google', 'microsoft', 'apple', 'github'] as AuthProviderType[],
    },
    providerAccountId: { type: String, required: true },
    providerEmail: { type: String, default: null, lowercase: true, trim: true },
    profileData: { type: Schema.Types.Mixed, default: {} },
    metadata: { type: Schema.Types.Mixed, default: {} },
  },
  {
    timestamps: true,
  }
);

AuthIdentitySchema.index({ provider: 1, providerAccountId: 1 }, { unique: true });
AuthIdentitySchema.index({ userId: 1, provider: 1 });
AuthIdentitySchema.index({ providerEmail: 1 });

export const AuthIdentityModel = mongoose.model<IAuthIdentityDocument>(
  'auth_identity',
  AuthIdentitySchema
);
