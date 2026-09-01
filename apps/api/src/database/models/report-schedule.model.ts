import { Schema, model, type Document } from 'mongoose';
import type { ReportSchedule } from '@voxera/types';

export interface ReportScheduleDocument extends Omit<ReportSchedule, '_id'>, Document {}

const reportScheduleSchema = new Schema<ReportScheduleDocument>(
  {
    organizationId: { type: String, required: true, index: true },
    workspaceId: { type: String, required: true, index: true },
    reportId: { type: String, required: true, index: true },
    frequency: { type: String, enum: ['daily', 'weekly', 'monthly'], required: true },
    time: { type: String, required: true },
    dayOfWeek: Number,
    dayOfMonth: Number,
    recipients: { type: [String], required: true },
    format: { type: String, enum: ['pdf', 'csv', 'json'], default: 'pdf' },
    enabled: { type: Boolean, default: true },
    lastRunAt: { type: Date, default: null },
    deletedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    collection: 'report_schedules',
  }
);

export const ReportScheduleModel = model<ReportScheduleDocument>(
  'ReportSchedule',
  reportScheduleSchema
);
