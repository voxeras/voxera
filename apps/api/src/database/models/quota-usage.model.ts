import { Schema, model, type Document } from 'mongoose';
import type { QuotaUsageDocument } from '@voxera/types';

export interface QuotaUsageModelDocument extends Omit<QuotaUsageDocument, '_id'>, Document {}

const quotaUsageSchema = new Schema<QuotaUsageModelDocument>(
  {
    organizationId: { type: String, required: true, index: true },
    periodMonth: { type: String, required: true, index: true }, // YYYY-MM
    aiCreditsUsed: { type: Number, default: 0 },
    aiCreditsLimit: { type: Number, default: 5000 },
    storageUsedBytes: { type: Number, default: 0 },
    storageLimitBytes: { type: Number, default: 5368709120 }, // 5GB default
    monthlyPublicationsDispatched: { type: Number, default: 0 },
    monthlyPublicationsLimit: { type: Number, default: 1000 },
    deletedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    collection: 'quota_usages',
  }
);

quotaUsageSchema.index({ organizationId: 1, periodMonth: 1 }, { unique: true });

export const QuotaUsageModel = model<QuotaUsageModelDocument>(
  'QuotaUsage',
  quotaUsageSchema
);
