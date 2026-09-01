import { Schema, model, type Document } from 'mongoose';
import type { NotificationPreferences } from '@voxera/types';

export interface NotificationPreferencesDocument extends Omit<NotificationPreferences, '_id'>, Document {}

const notificationPreferencesSchema = new Schema<NotificationPreferencesDocument>(
  {
    organizationId: { type: String, required: true, index: true },
    userId: { type: String, required: true, index: true },
    emailNotifications: { type: Boolean, default: true },
    inAppNotifications: { type: Boolean, default: true },
    categories: {
      type: Schema.Types.Mixed,
      default: {
        approval: true,
        publication: true,
        social: true,
        team: true,
        system: true,
        security: true,
        engagement: true,
        listening: true,
        automation: true,
        report: true,
      },
    },
    deletedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    collection: 'notification_preferences',
  }
);

notificationPreferencesSchema.index({ organizationId: 1, userId: 1 }, { unique: true });

export const NotificationPreferencesModel = model<NotificationPreferencesDocument>(
  'NotificationPreferences',
  notificationPreferencesSchema
);
