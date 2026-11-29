import { Schema, model, Document } from 'mongoose';

export type RetentionResourceType =
  | 'audit_logs'
  | 'webhook_events'
  | 'notifications'
  | 'failed_jobs'
  | 'analytics_raw'
  | 'social_messages';

export interface IDataRetentionPolicy extends Document {
  resourceType: RetentionResourceType;
  retentionDays: number;
  organizationId?: string; // Optional: custom org policy override
  enabled: boolean;
  legalHold: boolean;     // When true, automated purging is blocked
  createdAt: Date;
  updatedAt: Date;
}

const DataRetentionPolicySchema = new Schema<IDataRetentionPolicy>(
  {
    resourceType: {
      type: String,
      enum: ['audit_logs', 'webhook_events', 'notifications', 'failed_jobs', 'analytics_raw', 'social_messages'],
      required: true,
      index: true,
    },
    retentionDays: { type: Number, required: true, min: 1, max: 3650 },
    organizationId: { type: String, index: true },
    enabled: { type: Boolean, default: true },
    legalHold: { type: Boolean, default: false },
  },
  { timestamps: true, collection: 'data_retention_policies' }
);

DataRetentionPolicySchema.index({ resourceType: 1, organizationId: 1 }, { unique: true });

export const DataRetentionPolicyModel = model<IDataRetentionPolicy>(
  'DataRetentionPolicy',
  DataRetentionPolicySchema
);
