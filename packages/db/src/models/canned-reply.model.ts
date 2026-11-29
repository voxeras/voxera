import { Schema, model, type Document } from 'mongoose';
import type { CannedReply } from '@voxera/types';

export interface CannedReplyDocument extends Omit<CannedReply, '_id'>, Document {}

const cannedReplySchema = new Schema<CannedReplyDocument>(
  {
    organizationId: { type: String, required: true, index: true },
    workspaceId: { type: String, required: true, index: true },
    shortcut: { type: String, required: true },
    title: { type: String, required: true },
    content: { type: String, required: true },
    createdBy: { type: String, required: true },
    deletedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    collection: 'canned_replies',
  }
);

cannedReplySchema.index(
  { organizationId: 1, workspaceId: 1, shortcut: 1 },
  { unique: true }
);

export const CannedReplyModel = model<CannedReplyDocument>(
  'CannedReply',
  cannedReplySchema
);
