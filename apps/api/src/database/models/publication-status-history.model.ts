import mongoose, { Schema, Document } from 'mongoose';
import type { PublicationStatusHistoryEntry } from '@voxera/types';

export interface IPublicationStatusHistoryDocument
  extends Document,
    Omit<PublicationStatusHistoryEntry, '_id'> {}

const PublicationStatusHistorySchema = new Schema<IPublicationStatusHistoryDocument>(
  {
    publicationId: { type: String, required: true, ref: 'publication', index: true },
    organizationId: { type: String, required: true, ref: 'organization', index: true },
    workspaceId: { type: String, required: true, ref: 'workspace', index: true },
    previousStatus: {
      type: String,
      default: null,
    } as any,
    nextStatus: {
      type: String,
      required: true,
    } as any,
    source: {
      type: String,
      enum: ['user', 'scheduler', 'worker', 'reconciliation', 'system'],
      default: 'system',
    },
    actorId: { type: String, default: null, ref: 'user' },
    reason: { type: String, default: null },
    correlationId: { type: String, default: null },
  },
  {
    timestamps: true,
  }
);

PublicationStatusHistorySchema.index({ publicationId: 1, createdAt: -1 });
PublicationStatusHistorySchema.index({ organizationId: 1, workspaceId: 1, createdAt: -1 });

export const PublicationStatusHistoryModel = mongoose.model<IPublicationStatusHistoryDocument>(
  'publication_status_history',
  PublicationStatusHistorySchema
);
