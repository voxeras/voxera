import mongoose, { Schema, Document } from 'mongoose';
import type { PasswordResetToken } from '@voxera/types';

export interface IPasswordResetTokenDocument extends Document, Omit<PasswordResetToken, '_id'> {}

const PasswordResetTokenSchema = new Schema<IPasswordResetTokenDocument>(
  {
    userId: { type: String, required: true, ref: 'user' },
    tokenHash: { type: String, required: true },
    expiresAt: { type: Date, required: true },
    usedAt: { type: Date, default: null },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
);

PasswordResetTokenSchema.index({ tokenHash: 1 });
PasswordResetTokenSchema.index({ userId: 1 });
PasswordResetTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 86400 }); // Retain 24h after expiry for audit

export const PasswordResetTokenModel = mongoose.model<IPasswordResetTokenDocument>(
  'password_reset_token',
  PasswordResetTokenSchema
);
