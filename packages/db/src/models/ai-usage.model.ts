import { Schema, model, type Document } from 'mongoose';
import type { AiUsageRecord } from '@voxera/types';

export interface AiUsageDocument extends Omit<AiUsageRecord, '_id' | 'model'>, Document {
  aiModel: string;
}

const aiUsageSchema = new Schema<AiUsageDocument>(
  {
    organizationId: { type: String, required: true, index: true },
    userId: { type: String, required: true, index: true },
    requestId: String,
    feature: {
      type: String,
      enum: ['generate', 'rewrite', 'summarize', 'hashtags', 'sentiment', 'image'],
      required: true,
    },
    provider: { type: String, required: true },
    aiModel: { type: String, required: true },
    promptTokens: { type: Number, required: true },
    completionTokens: { type: Number, required: true },
    totalTokens: { type: Number, required: true },
    estimatedCostUsd: { type: Number, required: true },
    status: { type: String, enum: ['success', 'failed'], default: 'success' },
    deletedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    collection: 'ai_usage',
  }
);

aiUsageSchema.index({ organizationId: 1, createdAt: -1 });

export const AiUsageModel = model<AiUsageDocument>('AiUsage', aiUsageSchema);
