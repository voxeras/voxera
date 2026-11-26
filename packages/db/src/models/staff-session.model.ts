import mongoose, { Schema, Document, Types } from 'mongoose';

/** A staff refresh-token session for one console (admin or ops). */
export interface IStaffSessionDocument extends Document {
  staffUserId: Types.ObjectId;
  console: 'admin' | 'ops';
  refreshTokenHash: string;
  ip?: string;
  userAgent?: string;
  expiresAt: Date;
  revokedAt?: Date;
  createdAt: Date;
}

const StaffSessionSchema = new Schema<IStaffSessionDocument>(
  {
    staffUserId: { type: Schema.Types.ObjectId, ref: 'StaffUser', required: true, index: true },
    console: { type: String, enum: ['admin', 'ops'], required: true },
    refreshTokenHash: { type: String, required: true, unique: true },
    ip: { type: String },
    userAgent: { type: String },
    expiresAt: { type: Date, required: true },
    revokedAt: { type: Date },
  },
  { timestamps: { createdAt: true, updatedAt: false }, collection: 'staff_sessions' }
);

StaffSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const StaffSessionModel = mongoose.model<IStaffSessionDocument>('StaffSession', StaffSessionSchema);
