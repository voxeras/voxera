import { FeatureFlagModel } from '@voxera/db/models/feature-flag.model';
import { ProviderRateLimitModel } from '@voxera/db/models/provider-rate-limit.model';
import { DataRetentionPolicyModel } from '@voxera/db/models/data-retention-policy.model';
import { PrivacyExportRequestModel } from '@voxera/db/models/privacy-export-request.model';
import { PrivacyDeletionRequestModel } from '@voxera/db/models/privacy-deletion-request.model';
import { BackupVerificationModel } from '@voxera/db/models/backup-verification.model';

/**
 * Ensures all Phase 9 indexes are cleanly created across MongoDB collections.
 * Safe to run multiple times (idempotent).
 */
export async function ensurePhase9Indexes(): Promise<void> {
  // Feature flags
  await FeatureFlagModel.collection.createIndex({ key: 1, scope: 1, scopeId: 1 }, { unique: true });
  await FeatureFlagModel.collection.createIndex({ enabled: 1 });

  // Provider rate limits
  await ProviderRateLimitModel.collection.createIndex({ provider: 1, accountId: 1 }, { unique: true });
  await ProviderRateLimitModel.collection.createIndex({ resetAt: 1 });
  await ProviderRateLimitModel.collection.createIndex({ organizationId: 1 });

  // Data retention policies
  await DataRetentionPolicyModel.collection.createIndex({ resourceType: 1, organizationId: 1 }, { unique: true });

  // Privacy export requests
  await PrivacyExportRequestModel.collection.createIndex({ userId: 1, createdAt: -1 });
  await PrivacyExportRequestModel.collection.createIndex({ status: 1 });

  // Privacy deletion requests
  await PrivacyDeletionRequestModel.collection.createIndex({ status: 1, scheduledFor: 1 });
  await PrivacyDeletionRequestModel.collection.createIndex({ userId: 1, status: 1 });

  // Backup verifications
  await BackupVerificationModel.collection.createIndex({ backupType: 1, verifiedAt: -1 });
}
