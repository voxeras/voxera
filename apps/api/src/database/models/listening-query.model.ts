import { Schema, model, type Document } from 'mongoose';
import type { ListeningQuery } from '@voxera/types';

export interface ListeningQueryDocument extends Omit<ListeningQuery, '_id'>, Document {}

const listeningQuerySchema = new Schema<ListeningQueryDocument>(
  {
    organizationId: { type: String, required: true, index: true },
    workspaceId: { type: String, required: true, index: true },
    name: { type: String, required: true },
    description: String,
    keywords: { type: [String], required: true },
    excludedKeywords: { type: [String], default: [] },
    matchTypes: {
      type: [String],
      enum: ['keyword', 'hashtag', 'mention'],
      default: ['keyword', 'hashtag', 'mention'],
    },
    languages: { type: [String], default: ['en'] },
    providers: { type: [String], required: true },
    enabled: { type: Boolean, default: true },
    note: { type: String, default: null },
    lastIngestedAt: { type: Date, default: null },
    createdBy: { type: String, required: true },
    deletedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    collection: 'listening_queries',
  }
);

export const ListeningQueryModel = model<ListeningQueryDocument>(
  'ListeningQuery',
  listeningQuerySchema
);
