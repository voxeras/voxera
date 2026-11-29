import mongoose, { Schema, Document } from 'mongoose';

/** Internal staff roles. Customer accounts never carry these. */
export const STAFF_ROLES = ['superadmin', 'engineer', 'support', 'sales', 'finance'] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];

export interface IStaffUserDocument extends Document {
  email: string;
  name: string;
  passwordHash: string;
  roles: StaffRole[];
  status: 'active' | 'disabled';
  /** AES-GCM encrypted TOTP secret (see @voxera/staff-auth). */
  totpSecretEncrypted?: string;
  totpEnabled: boolean;
  /** Last accepted TOTP time step; older or equal codes are refused (no replay). */
  totpLastStep?: number;
  failedLoginCount: number;
  lockedUntil?: Date;
  lastLoginAt?: Date;
  lastLoginIp?: string;
  createdAt: Date;
  updatedAt: Date;
}

const StaffUserSchema = new Schema<IStaffUserDocument>(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    roles: { type: [String], enum: STAFF_ROLES as unknown as string[], default: [] },
    status: { type: String, enum: ['active', 'disabled'], default: 'active' },
    totpSecretEncrypted: { type: String, select: false },
    totpEnabled: { type: Boolean, default: false },
    totpLastStep: { type: Number, select: false },
    failedLoginCount: { type: Number, default: 0 },
    lockedUntil: { type: Date },
    lastLoginAt: { type: Date },
    lastLoginIp: { type: String },
  },
  { timestamps: true, collection: 'staff_users' }
);

export const StaffUserModel = mongoose.model<IStaffUserDocument>('StaffUser', StaffUserSchema);
