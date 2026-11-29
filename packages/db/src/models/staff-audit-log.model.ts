import mongoose, { Schema, Document, Types } from 'mongoose';

/** Every write a staff member makes in the admin or ops console. Append-only. */
export interface IStaffAuditLogDocument extends Document {
  staffUserId?: Types.ObjectId;
  staffEmail?: string;
  console: 'admin' | 'ops';
  action: string;
  targetType?: string;
  targetId?: string;
  /** Customer organization the action touched, when there is one. */
  organizationId?: Types.ObjectId;
  metadata?: Record<string, unknown>;
  ip?: string;
  createdAt: Date;
}

const StaffAuditLogSchema = new Schema<IStaffAuditLogDocument>(
  {
    staffUserId: { type: Schema.Types.ObjectId, ref: 'StaffUser', index: true },
    staffEmail: { type: String },
    console: { type: String, enum: ['admin', 'ops'], required: true },
    action: { type: String, required: true, index: true },
    targetType: { type: String },
    targetId: { type: String },
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', index: true },
    metadata: { type: Schema.Types.Mixed },
    ip: { type: String },
  },
  { timestamps: { createdAt: true, updatedAt: false }, collection: 'staff_audit_logs' }
);

StaffAuditLogSchema.index({ createdAt: -1 });

export const StaffAuditLogModel = mongoose.model<IStaffAuditLogDocument>('StaffAuditLog', StaffAuditLogSchema);
