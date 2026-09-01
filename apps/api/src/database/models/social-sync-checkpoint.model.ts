import { Schema, model, Document } from 'mongoose';

export type SyncType = 'metrics' | 'audience' | 'content_performance' | 'mentions' | 'comments';
export type SyncStatus = 'idle' | 'running' | 'failed' | 'completed';

export interface ISocialSyncCheckpoint extends Document {
  organizationId: string;
  workspaceId?: string;
  socialProviderAccountId: string;
  provider: string;
  syncType: SyncType;
  cursor?: string;          // Provider-specific pagination cursor/token
  lastSyncedAt?: Date;
  status: SyncStatus;
  lastError?: string;
  consecutiveFailures: number;
  createdAt: Date;
  updatedAt: Date;
}

const SocialSyncCheckpointSchema = new Schema<ISocialSyncCheckpoint>(
  {
    organizationId: { type: String, required: true },
    workspaceId: { type: String },
    socialProviderAccountId: { type: String, required: true },
    provider: { type: String, required: true },
    syncType: {
      type: String,
      enum: ['metrics', 'audience', 'content_performance', 'mentions', 'comments'],
      required: true,
    },
    cursor: { type: String },
    lastSyncedAt: { type: Date },
    status: {
      type: String,
      enum: ['idle', 'running', 'failed', 'completed'],
      default: 'idle',
    },
    lastError: { type: String },
    consecutiveFailures: { type: Number, default: 0 },
  },
  { timestamps: true }
);

// One checkpoint per account per sync type
SocialSyncCheckpointSchema.index(
  { socialProviderAccountId: 1, syncType: 1 },
  { unique: true }
);
SocialSyncCheckpointSchema.index({ organizationId: 1, status: 1 });

export const SocialSyncCheckpointModel = model<ISocialSyncCheckpoint>(
  'SocialSyncCheckpoint',
  SocialSyncCheckpointSchema,
  'social_sync_checkpoints'
);
