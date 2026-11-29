import { Schema, model, type Document } from 'mongoose';
import type { Report } from '@voxera/types';

export interface ReportDocument extends Omit<Report, '_id'>, Document {}

const reportSchema = new Schema<ReportDocument>(
  {
    organizationId: { type: String, required: true, index: true },
    workspaceId: { type: String, required: true, index: true },
    title: { type: String, required: true },
    description: String,
    templateType: {
      type: String,
      enum: ['executive', 'monthly', 'content', 'engagement', 'campaign', 'custom'],
      default: 'custom',
    },
    dateRange: { type: String, default: '30d' },
    campaignId: { type: String, default: null },
    sections: [
      {
        id: { type: String, required: true },
        title: { type: String, required: true },
        description: String,
        blocks: [
          {
            id: { type: String, required: true },
            type: { type: String, enum: ['metric', 'chart', 'table', 'text'], required: true },
            title: { type: String, required: true },
            config: { type: Schema.Types.Mixed, default: {} },
          },
        ],
      },
    ],
    createdBy: { type: String, required: true },
    deletedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    collection: 'reports',
  }
);

export const ReportModel = model<ReportDocument>('Report', reportSchema);
