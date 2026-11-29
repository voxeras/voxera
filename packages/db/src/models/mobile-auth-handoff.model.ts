import mongoose, { Schema, Document } from 'mongoose';

/**
 * Hands an SSO sign-in from the browser to the mobile app without putting tokens in a URL.
 * The app starts it and keeps the secret; the SSO callback marks it ready; the app trades
 * handoffId + secret for tokens exactly once. Expires after 10 minutes.
 */
export interface IMobileAuthHandoffDocument extends Document {
  handoffId: string;
  secretHash: string;
  status: 'pending' | 'ready' | 'used';
  /** Encrypted {accessToken, refreshToken}, set by the callback and cleared on exchange. */
  encryptedTokens: string | null;
  expiresAt: Date;
  createdAt: Date;
}

const MobileAuthHandoffSchema = new Schema<IMobileAuthHandoffDocument>(
  {
    handoffId: { type: String, required: true, unique: true },
    secretHash: { type: String, required: true },
    status: { type: String, enum: ['pending', 'ready', 'used'], default: 'pending' },
    encryptedTokens: { type: String, default: null },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false }, collection: 'mobile_auth_handoffs' }
);

MobileAuthHandoffSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const MobileAuthHandoffModel = mongoose.model<IMobileAuthHandoffDocument>('MobileAuthHandoff', MobileAuthHandoffSchema);
