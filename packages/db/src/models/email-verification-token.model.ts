import mongoose, { Schema, Document } from 'mongoose';
import type { EmailVerificationToken } from '@voxera/types';

export interface IEmailVerificationTokenDocument
  extends Document,
    Omit<EmailVerificationToken, '_id'> {}

const EmailVerificationTokenSchema = new Schema<IEmailVerificationTokenDocument>(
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

EmailVerificationTokenSchema.index({ tokenHash: 1 });
EmailVerificationTokenSchema.index({ userId: 1 });
EmailVerificationTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 86400 });

export const EmailVerificationTokenModel = mongoose.model<IEmailVerificationTokenDocument>(
  'email_verification_token',
  EmailVerificationTokenSchema
);
