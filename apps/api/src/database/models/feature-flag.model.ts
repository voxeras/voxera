import { Schema, model, Document } from 'mongoose';

export type FeatureFlagScope = 'global' | 'organization' | 'workspace' | 'user';

export interface IFeatureFlag extends Document {
  key: string;
  name: string;
  description?: string;
  enabled: boolean;
  scope: FeatureFlagScope;
  scopeId?: string; // organizationId, workspaceId, or userId when scope != 'global'
  rolloutPercentage: number; // 0 to 100
  metadata?: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

const FeatureFlagSchema = new Schema<IFeatureFlag>(
  {
    key: { type: String, required: true, trim: true },
    name: { type: String, required: true, trim: true },
    description: { type: String },
    enabled: { type: Boolean, required: true, default: false },
    scope: {
      type: String,
      enum: ['global', 'organization', 'workspace', 'user'],
      default: 'global',
      required: true,
    },
    scopeId: { type: String },
    rolloutPercentage: { type: Number, min: 0, max: 100, default: 100 },
    metadata: { type: Schema.Types.Mixed },
  },
  { timestamps: true, collection: 'feature_flags' }
);

FeatureFlagSchema.index({ key: 1, scope: 1, scopeId: 1 }, { unique: true });
FeatureFlagSchema.index({ enabled: 1 });

export const FeatureFlagModel = model<IFeatureFlag>('FeatureFlag', FeatureFlagSchema);
