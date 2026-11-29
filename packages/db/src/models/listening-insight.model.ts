import mongoose, { Schema, Document } from 'mongoose';

/** AI topics and weekly digests for a listening stream. Cached so we don't re-run the AI on every view. */
export interface IListeningInsightDocument extends Document {
  organizationId: string;
  workspaceId: string;
  queryId: string;
  kind: 'topics' | 'digest';
  periodStart: Date;
  periodEnd: Date;
  data: Record<string, unknown>;
  createdAt: Date;
}

const ListeningInsightSchema = new Schema<IListeningInsightDocument>(
  {
    organizationId: { type: String, required: true, index: true },
    workspaceId: { type: String, required: true, index: true },
    queryId: { type: String, required: true, index: true },
    kind: { type: String, enum: ['topics', 'digest'], required: true },
    periodStart: { type: Date, required: true },
    periodEnd: { type: Date, required: true },
    data: { type: Schema.Types.Mixed, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false }, collection: 'listening_insights' }
);

ListeningInsightSchema.index({ queryId: 1, kind: 1, createdAt: -1 });
ListeningInsightSchema.index({ createdAt: 1 }, { expireAfterSeconds: 180 * 86_400 });

export const ListeningInsightModel = mongoose.model<IListeningInsightDocument>('ListeningInsight', ListeningInsightSchema);
