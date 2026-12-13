import { Schema, model, type Document } from 'mongoose';
import type { AuditLogDocument } from '@voxera/types';

export interface AuditLogModelDocument extends Omit<AuditLogDocument, '_id'>, Document {}

const auditLogSchema = new Schema<AuditLogModelDocument>(
  {
    organizationId: { type: String, required: true, index: true },
    actor: {
      id: { type: String, required: true },
      name: { type: String, required: true },
      // Empty for system events and for actors known only by id.
      email: { type: String, default: '' },
      ipAddress: String,
      userAgent: String,
    },
    action: { type: String, required: true, index: true },
    resourceType: { type: String, required: true, index: true },
    resourceId: { type: String, required: true },
    requestId: String,
    before: { type: Schema.Types.Mixed, default: null },
    after: { type: Schema.Types.Mixed, default: null },
    metadata: { type: Schema.Types.Mixed, default: {} },
    deletedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    collection: 'audit_logs',
  }
);

auditLogSchema.index({ organizationId: 1, createdAt: -1 });

export const AuditLogModel = model<AuditLogModelDocument>('AuditLog', auditLogSchema);
