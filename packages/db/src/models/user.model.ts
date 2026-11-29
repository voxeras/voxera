import mongoose, { Schema, Document } from 'mongoose';
import type { User, UserStatus, PlatformRole } from '@voxera/types';

export interface IUserDocument extends Document, Omit<User, '_id'> {}

const UserSchema = new Schema<IUserDocument>(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    emailVerified: { type: Boolean, default: false },
    passwordHash: { type: String, default: null },
    firstName: { type: String, required: true, trim: true },
    lastName: { type: String, required: true, trim: true },
    avatar: { type: String, default: null },
    timezone: { type: String, default: 'UTC' },
    locale: { type: String, default: 'en' },
    theme: { type: String, enum: ['light', 'dark', 'system'], default: 'system' },
    density: { type: String, enum: ['comfortable', 'compact'], default: 'comfortable' },
    status: {
      type: String,
      enum: ['active', 'suspended', 'deactivated'] as UserStatus[],
      default: 'active',
    },
    lastLoginAt: { type: Date, default: null },
    mfaEnabled: { type: Boolean, default: false },
    mfaSecret: { type: Schema.Types.Mixed, default: null },
    platformRole: {
      type: String,
      enum: ['platform_admin', 'user'] as PlatformRole[],
      default: 'user',
    },
    notificationPreferences: {
      email: { type: Boolean, default: true },
      inApp: { type: Boolean, default: true },
      push: { type: Boolean, default: false },
    },
    onboardingCompleted: { type: Boolean, default: false },
    onboardingStep: { type: Number, default: 1 },
    onboardingMetadata: { type: Schema.Types.Mixed, default: {} },
    checklistDismissed: { type: Boolean, default: false },
    deletedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
  }
);

UserSchema.index({ status: 1, deletedAt: 1 });
UserSchema.index({ createdAt: -1 });

export const UserModel = mongoose.model<IUserDocument>('user', UserSchema);
