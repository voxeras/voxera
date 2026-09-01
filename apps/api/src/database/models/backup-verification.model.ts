import { Schema, model, Document } from 'mongoose';

export type BackupType = 'mongodb' | 'redis' | 's3';
export type BackupVerificationStatus = 'verified' | 'failed';

export interface IBackupVerification extends Document {
  backupType: BackupType;
  status: BackupVerificationStatus;
  verifiedAt: Date;
  recoveryPoint: Date;
  sizeBytes?: number;
  durationSeconds?: number;
  metadata?: Record<string, unknown>;
  createdAt: Date;
}

const BackupVerificationSchema = new Schema<IBackupVerification>(
  {
    backupType: {
      type: String,
      enum: ['mongodb', 'redis', 's3'],
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: ['verified', 'failed'],
      required: true,
      index: true,
    },
    verifiedAt: { type: Date, required: true },
    recoveryPoint: { type: Date, required: true },
    sizeBytes: { type: Number },
    durationSeconds: { type: Number },
    metadata: { type: Schema.Types.Mixed },
  },
  { timestamps: true, collection: 'backup_verifications' }
);

BackupVerificationSchema.index({ backupType: 1, verifiedAt: -1 });

export const BackupVerificationModel = model<IBackupVerification>(
  'BackupVerification',
  BackupVerificationSchema
);
