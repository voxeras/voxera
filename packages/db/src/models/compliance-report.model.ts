import mongoose, { Schema, Document } from 'mongoose';
import { ComplianceReport } from '@voxera/types';

export interface ComplianceReportDocument
  extends Omit<ComplianceReport, '_id' | 'createdAt' | 'updatedAt'>,
    Document {}

const ComplianceReportSchema = new Schema<ComplianceReportDocument>(
  {
    organizationId: {
      type: String,
      required: true,
      index: true,
    },
    deletedAt: {
      type: Date,
      default: null,
      index: true,
    },
    reportType: {
      type: String,
      enum: [
        'access',
        'security_policy',
        'audit',
        'data_retention',
        'legal_hold',
        'user_activity',
        'integration_access',
      ],
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: ['requested', 'generating', 'completed', 'failed'],
      default: 'requested',
      index: true,
    },
    requestedBy: {
      type: String,
      required: true,
    },
    downloadUrl: {
      type: String,
    },
    expiresAt: {
      type: Date,
      index: true,
    },
    error: {
      type: String,
    },
    parameters: {
      type: Schema.Types.Mixed,
    },
  },
  {
    timestamps: true,
    collection: 'compliance_reports',
  }
);

ComplianceReportSchema.index({ organizationId: 1, createdAt: -1 });

export const ComplianceReportModel =
  mongoose.models.ComplianceReport ||
  mongoose.model<ComplianceReportDocument>('ComplianceReport', ComplianceReportSchema);
