import { SocialSyncCheckpointModel, type SyncType, type SyncStatus } from '@voxera/db/models/social-sync-checkpoint.model';
import { SocialProviderAccountModel } from '@voxera/db/models/social-provider-account.model';
import { PROVIDER_CAPABILITIES } from '@voxera/constants';
import { BadRequestError, NotFoundError } from '../../common/errors';

export class SocialSyncService {
  /**
   * List all synchronization checkpoints for accounts in an organization.
   */
  public async getCheckpoints(organizationId: string) {
    const checkpoints = await SocialSyncCheckpointModel.find({ organizationId }).sort({ updatedAt: -1 });
    return checkpoints.map((cp) => ({
      id: cp._id.toString(),
      socialProviderAccountId: cp.socialProviderAccountId,
      provider: cp.provider,
      syncType: cp.syncType,
      cursor: cp.cursor,
      lastSyncedAt: cp.lastSyncedAt?.toISOString() ?? null,
      status: cp.status,
      lastError: cp.lastError ?? null,
      consecutiveFailures: cp.consecutiveFailures,
    }));
  }

  /**
   * Get or create a checkpoint for an account and syncType.
   */
  public async getOrCreateCheckpoint(
    organizationId: string,
    socialProviderAccountId: string,
    provider: string,
    syncType: SyncType
  ) {
    let checkpoint = await SocialSyncCheckpointModel.findOne({
      socialProviderAccountId,
      syncType,
    });

    if (!checkpoint) {
      checkpoint = await SocialSyncCheckpointModel.create({
        organizationId,
        socialProviderAccountId,
        provider,
        syncType,
        status: 'idle',
        consecutiveFailures: 0,
      });
    }

    return checkpoint;
  }

  /**
   * Update checkpoint status and cursor after an incremental sync run.
   */
  public async updateCheckpoint(
    socialProviderAccountId: string,
    syncType: SyncType,
    updates: {
      cursor?: string;
      status: SyncStatus;
      lastError?: string;
    }
  ) {
    const isSuccess = updates.status === 'completed';

    const setFields: Record<string, unknown> = {
      status: updates.status,
      ...(updates.cursor !== undefined ? { cursor: updates.cursor } : {}),
      ...(updates.lastError !== undefined ? { lastError: updates.lastError } : {}),
      ...(isSuccess ? { lastSyncedAt: new Date(), consecutiveFailures: 0 } : {}),
    };

    const updateDoc: Record<string, unknown> = { $set: setFields };
    if (!isSuccess && updates.status === 'failed') {
      updateDoc.$inc = { consecutiveFailures: 1 };
    }

    return SocialSyncCheckpointModel.findOneAndUpdate(
      { socialProviderAccountId, syncType },
      updateDoc,
      { returnDocument: 'after', upsert: true }
    );
  }

  /**
   * Trigger an on-demand sync for a specific social account.
   * Validates that the provider actually supports analytics/sync capabilities.
   */
  public async triggerSync(
    organizationId: string,
    socialProviderAccountId: string,
    syncType: SyncType = 'metrics'
  ) {
    const account = await SocialProviderAccountModel.findOne({
      _id: socialProviderAccountId,
      organizationId,
      deletedAt: null,
    });

    if (!account) {
      throw new NotFoundError('Social provider account not found');
    }

    // Check provider capability
    const caps = (PROVIDER_CAPABILITIES as any)[account.provider];
    if (caps && !caps.analytics && (syncType === 'metrics' || syncType === 'audience')) {
      throw new BadRequestError(
        `Provider '${account.provider}' does not support live ${syncType} synchronization`
      );
    }

    const checkpoint = await this.getOrCreateCheckpoint(
      organizationId,
      socialProviderAccountId,
      account.provider,
      syncType
    );

    checkpoint.status = 'running';
    await checkpoint.save();

    const accountLabel = account.displayName || account.username || account.providerAccountId;
    return {
      message: `Sync initiated for ${account.provider} (${accountLabel})`,
      syncType,
      checkpointId: checkpoint._id.toString(),
      status: 'running',
    };
  }
}
