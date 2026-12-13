import { Schema, model, type Document } from 'mongoose';
import type { Notification } from '@voxera/types';

export interface NotificationDocument extends Omit<Notification, '_id'>, Document {}

const notificationSchema = new Schema<NotificationDocument>(
  {
    organizationId: { type: String, required: true, index: true },
    userId: { type: String, required: true, index: true },
    category: {
      type: String,
      enum: [
        'approval',
        'publication',
        'social',
        'team',
        'system',
        'security',
        'engagement',
        'listening',
        'automation',
        'report',
        'inbox',
        'billing',
      ],
      required: true,
      index: true,
    },
    title: { type: String, required: true },
    message: { type: String, required: true },
    read: { type: Boolean, default: false, index: true },
    deepLink: String,
    metadata: { type: Schema.Types.Mixed, default: {} },
    deletedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    collection: 'notifications',
  }
);

notificationSchema.index({ userId: 1, read: 1, createdAt: -1 });

export const NotificationModel = model<NotificationDocument>(
  'Notification',
  notificationSchema
);
