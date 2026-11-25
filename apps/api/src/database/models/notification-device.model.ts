import { Schema, model, type Document } from 'mongoose';

export interface NotificationDeviceDocument extends Document {
  userId: string;
  token: string;
  platform: 'ios' | 'android';
  createdAt: Date;
  updatedAt: Date;
}

const notificationDeviceSchema = new Schema<NotificationDeviceDocument>(
  {
    userId: { type: String, required: true, index: true },
    token: { type: String, required: true },
    platform: { type: String, enum: ['ios', 'android'], required: true },
  },
  { timestamps: true, collection: 'notification_devices' }
);

notificationDeviceSchema.index({ token: 1 }, { unique: true });
notificationDeviceSchema.index({ userId: 1, token: 1 });

export const NotificationDeviceModel = model<NotificationDeviceDocument>(
  'NotificationDevice',
  notificationDeviceSchema
);
