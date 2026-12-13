import crypto from 'crypto';
import { FeatureFlagModel, type FeatureFlagScope, type IFeatureFlag } from '@voxera/db/models/feature-flag.model';
import { NotFoundError } from '../../common/errors';

export interface EvaluationContext {
  userId?: string;
  organizationId?: string;
  workspaceId?: string;
}

/**
 * Deterministically computes a bucket (0-99) for a user/org and flag key.
 */
export function hashToBucket(key: string, entityId: string): number {
  const hash = crypto.createHash('md5').update(`${key}:${entityId}`).digest('hex');
  const num = parseInt(hash.slice(0, 8), 16);
  return num % 100;
}

export class FeatureFlagService {
  /**
   * Evaluates whether a specific feature flag is enabled for a given context.
   */
  public async isEnabled(key: string, context: EvaluationContext = {}): Promise<boolean> {
    const flags = await FeatureFlagModel.find({ key });

    if (flags.length === 0) {
      return false;
    }

    // 1. User Scope Override
    if (context.userId) {
      const userFlag = flags.find((f) => f.scope === 'user' && f.scopeId === context.userId);
      if (userFlag) return userFlag.enabled;
    }

    // 2. Workspace Scope Override
    if (context.workspaceId) {
      const wsFlag = flags.find((f) => f.scope === 'workspace' && f.scopeId === context.workspaceId);
      if (wsFlag) return wsFlag.enabled;
    }

    // 3. Organization Scope Override
    if (context.organizationId) {
      const orgFlag = flags.find((f) => f.scope === 'organization' && f.scopeId === context.organizationId);
      if (orgFlag) return orgFlag.enabled;
    }

    // 4. Global Flag with Percentage Rollout
    const globalFlag = flags.find((f) => f.scope === 'global');
    if (!globalFlag || !globalFlag.enabled) {
      return false;
    }

    // If 100% rollout, immediately true
    if (globalFlag.rolloutPercentage >= 100) {
      return true;
    }

    if (globalFlag.rolloutPercentage <= 0) {
      return false;
    }

    // Deterministic percentage rollout based on userId or organizationId
    const entityId = context.userId || context.organizationId || 'anonymous';
    const bucket = hashToBucket(key, entityId);
    return bucket < globalFlag.rolloutPercentage;
  }

  /**
   * Resolves a map of all enabled feature flag keys for a tenant/user context.
   */
  public async resolveFlags(context: EvaluationContext = {}): Promise<Record<string, boolean>> {
    let allFlags = await FeatureFlagModel.find();

    // In dev / test when empty, populate standard default flags
    if (allFlags.length === 0) {
      allFlags = (await this.seedDefaultFlags()) as any;
    }

    const uniqueKeys = Array.from(new Set(allFlags.map((f) => f.key)));
    const evaluated: Record<string, boolean> = {};

    for (const key of uniqueKeys) {
      evaluated[key] = await this.isEnabled(key, context);
    }

    return evaluated;
  }

  /**
   * Lists all feature flag definitions (Admin API).
   */
  public async listFlags(): Promise<IFeatureFlag[]> {
    let flags = await FeatureFlagModel.find().sort({ createdAt: -1 });
    if (flags.length === 0) {
      flags = (await this.seedDefaultFlags()) as any;
    }
    return flags;
  }

  public async createFlag(data: {
    key: string;
    name: string;
    description?: string;
    enabled: boolean;
    scope?: FeatureFlagScope;
    scopeId?: string;
    rolloutPercentage?: number;
    metadata?: Record<string, unknown>;
  }): Promise<IFeatureFlag> {
    return FeatureFlagModel.create({
      ...data,
      scope: data.scope || 'global',
      rolloutPercentage: data.rolloutPercentage ?? 100,
    });
  }

  public async updateFlag(
    id: string,
    updates: Partial<{
      name: string;
      description: string;
      enabled: boolean;
      scope: FeatureFlagScope;
      scopeId: string;
      rolloutPercentage: number;
      metadata: Record<string, unknown>;
    }>
  ): Promise<IFeatureFlag> {
    const flag = await FeatureFlagModel.findByIdAndUpdate(id, { $set: updates }, { returnDocument: 'after' });
    if (!flag) throw new NotFoundError('Feature flag not found');
    return flag;
  }

  public async deleteFlag(id: string): Promise<{ success: boolean }> {
    const res = await FeatureFlagModel.findByIdAndDelete(id);
    if (!res) throw new NotFoundError('Feature flag not found');
    return { success: true };
  }

  private async seedDefaultFlags(): Promise<IFeatureFlag[]> {
    const defaults = [
      { key: 'new-composer', name: 'New Universal Composer', description: 'Next-gen rich media multi-platform composer', enabled: true, scope: 'global' as const, rolloutPercentage: 100 },
      { key: 'social-listening-live', name: 'Real-time Social Listening', description: 'Live brand query stream ingestion', enabled: true, scope: 'global' as const, rolloutPercentage: 100 },
      { key: 'ai-smart-tagger', name: 'AI Smart Auto-Tagging', description: 'Automatic hashtag and category detection', enabled: true, scope: 'global' as const, rolloutPercentage: 100 },
      { key: 'sse-streaming-notifications', name: 'SSE Live Notifications', description: 'Server-Sent Events real-time bell updates', enabled: true, scope: 'global' as const, rolloutPercentage: 100 },
      { key: 'stripe-billing-portal', name: 'Self-Serve Stripe Portal', description: 'Direct customer portal subscription management', enabled: true, scope: 'global' as const, rolloutPercentage: 100 },
    ];

    try {
      return (await FeatureFlagModel.insertMany(defaults)) as unknown as IFeatureFlag[];
    } catch {
      return FeatureFlagModel.find();
    }
  }
}

export const featureFlagService = new FeatureFlagService();
