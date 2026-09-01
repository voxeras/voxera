import { Schema, model, Document } from 'mongoose';

export type ExportStatus = 'requested' | 'processing' | 'completed' | 'failed' | 'expired';

export interface IPrivacyExportRequest extends Document {
  userId: string;
  organizationId: string;
  status: ExportStatus;
  downloadUrl?: string;
  fileSizeBytes?: number;
  expiresAt?: Date;
  error?: string;
  requestedAt: Date;
  completedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const PrivacyExportRequestSchema = new Schema<IPrivacyExportRequest>(
  {
    userId: { type: String, required: true, index: true },
    organizationId: { type: String, required: true, index: true },
    status: {
      type: String,
      enum: ['requested', 'processing', 'completed', 'failed', 'expired'],
      default: 'requested',
      index: true,
    },
    downloadUrl: { type: String },
    fileSizeBytes: { type: Number },
    expiresAt: { type: Date },
    error: { type: String },
    requestedAt: { type: Date, default: Date.now },
    completedAt: { type: Date },
  },
  { timestamps: true, collection: 'privacy_export_requests' }
);

PrivacyExportRequestSchema.index({ userId: 1, createdAt: -1 });

export const PrivacyExportRequestModel = model<IPrivacyExportRequest>(
  'PrivacyExportRequest',
  PrivacyExportRequestSchema
);
