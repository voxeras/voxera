import { Schema, model, Document } from 'mongoose';

export interface IProviderRateLimit extends Document {
  provider: string;
  accountId?: string;
  organizationId?: string;
  limit: number;
  remaining: number;
  resetAt: Date;
  lastUpdatedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const ProviderRateLimitSchema = new Schema<IProviderRateLimit>(
  {
    provider: { type: String, required: true, index: true },
    accountId: { type: String, index: true },
    organizationId: { type: String, index: true },
    limit: { type: Number, required: true },
    remaining: { type: Number, required: true },
    resetAt: { type: Date, required: true },
    lastUpdatedAt: { type: Date, default: Date.now },
  },
  { timestamps: true, collection: 'provider_rate_limits' }
);

// One rate limit state per provider + accountId
ProviderRateLimitSchema.index({ provider: 1, accountId: 1 }, { unique: true });
ProviderRateLimitSchema.index({ resetAt: 1 });

export const ProviderRateLimitModel = model<IProviderRateLimit>(
  'ProviderRateLimit',
  ProviderRateLimitSchema
);
