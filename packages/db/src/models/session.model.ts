import mongoose, { Schema, Document } from 'mongoose';
import type { Session } from '@voxera/types';

export interface ISessionDocument extends Document, Omit<Session, '_id'> {}

const SessionSchema = new Schema<ISessionDocument>(
  {
    userId: { type: String, required: true, ref: 'user' },
    refreshTokenHash: { type: String, required: true },
    tokenFamily: { type: String, required: true },
    userAgent: { type: String, default: '' },
    ipAddress: { type: String, default: '' },
    deviceInfo: {
      browser: { type: String, default: 'Unknown' },
      os: { type: String, default: 'Unknown' },
      device: { type: String, default: 'Desktop' },
    },
    isValid: { type: Boolean, default: true },
    expiresAt: { type: Date, required: true },
    lastActiveAt: { type: Date, default: Date.now },
  },
  {
    timestamps: true,
  }
);

SessionSchema.index({ userId: 1, isValid: 1 });
SessionSchema.index({ refreshTokenHash: 1 });
SessionSchema.index({ tokenFamily: 1 });
SessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 }); // Automatic cleanup after expiry

export const SessionModel = mongoose.model<ISessionDocument>('session', SessionSchema);
