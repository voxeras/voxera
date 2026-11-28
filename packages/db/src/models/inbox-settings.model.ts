import mongoose, { Schema, Document } from 'mongoose';

export interface BusinessHoursDay {
  /** 0 = Sunday … 6 = Saturday */
  day: number;
  start: string; // "09:00"
  end: string; // "18:00"
}

/** Per-workspace inbox behaviour: opening hours, away message and reply-time targets. */
export interface IInboxSettingsDocument extends Document {
  organizationId: string;
  workspaceId: string;
  timezone: string;
  businessHours: BusinessHoursDay[];
  away: { enabled: boolean; text: string };
  sla: { enabled: boolean; minutes: { low: number; normal: number; high: number; urgent: number } };
  /** Footer added to automated public replies so customers know a person didn't write them. */
  automatedFooter: string;
  updatedAt: Date;
}

const InboxSettingsSchema = new Schema<IInboxSettingsDocument>(
  {
    organizationId: { type: String, required: true, index: true },
    workspaceId: { type: String, required: true, unique: true },
    timezone: { type: String, default: 'UTC' },
    businessHours: {
      type: [{ _id: false, day: { type: Number, min: 0, max: 6 }, start: String, end: String }],
      default: [1, 2, 3, 4, 5].map((day) => ({ day, start: '09:00', end: '18:00' })),
    },
    away: {
      enabled: { type: Boolean, default: false },
      text: { type: String, default: 'Thanks for your message! We’re away right now and will reply when we’re back.' },
    },
    sla: {
      enabled: { type: Boolean, default: false },
      minutes: {
        low: { type: Number, default: 1440 },
        normal: { type: Number, default: 240 },
        high: { type: Number, default: 60 },
        urgent: { type: Number, default: 15 },
      },
    },
    automatedFooter: { type: String, default: '(Automated reply)' },
  },
  { timestamps: true, collection: 'inbox_settings' }
);

export const InboxSettingsModel = mongoose.model<IInboxSettingsDocument>('InboxSettings', InboxSettingsSchema);
