import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import { PrivacyDeletionRequestModel } from '@voxera/db/models/privacy-deletion-request.model';
import { UserModel } from '@voxera/db/models/user.model';
import { OrganizationModel } from '@voxera/db/models/organization.model';
import { OrganizationMembershipModel } from '@voxera/db/models/organization-membership.model';
import { WorkspaceMembershipModel } from '@voxera/db/models/workspace-membership.model';
import { SessionModel } from '@voxera/db/models/session.model';
import { NotificationDeviceModel } from '@voxera/db/models/notification-device.model';
import { MediaAssetModel } from '@voxera/db/models/media-asset.model';
import { MediaAssetVariantModel } from '@voxera/db/models/media-asset-variant.model';
import { AuditLogModel } from '@voxera/db/models/audit-log.model';
import { auditEntry } from '../audit/audit-entry';
import { storageService } from '../../common/services/storage.service';
import { logger } from '../../common/utils/logger';

/** Days a soft-deleted organization is kept (so it can be restored) before it is purged. */
export const ORGANIZATION_PURGE_AFTER_DAYS = 30;

/**
 * Collections we keep after an organization is purged, and why. Everything else
 * that carries an organizationId is deleted.
 */
export const RETAINED_COLLECTIONS: Record<string, string> = {
  subscriptions: 'tax and accounting records',
  billing_customers: 'tax and accounting records',
  privacy_deletion_requests: 'proof that the deletion was carried out',
  platform_data_requests: 'proof that platform deletion requests were honoured',
  staff_audit_logs: 'security record of staff actions',
};

let allModelsLoaded = false;
/**
 * A model only exists in mongoose.models once its file is imported, and some
 * (e.g. the ops CRM models) are never imported by the API. Load every model in
 * @voxera/db so a purge can't silently miss a collection.
 */
export function loadAllModels() {
  if (allModelsLoaded) return;
  const dir = path.dirname(require.resolve('@voxera/db/models/user.model'));
  for (const file of fs.readdirSync(dir)) {
    if (/\.model\.(ts|js)$/.test(file)) require(path.join(dir, file));
  }
  allModelsLoaded = true;
}

function organizationScopedModels() {
  loadAllModels();
  return Object.values(mongoose.models).filter(
    (model) => model.schema.path('organizationId') && !RETAINED_COLLECTIONS[model.collection.collectionName] && model.collection.collectionName !== 'organizations'
  );
}

/** Removes an organization and everything scoped to it, including its media files. */
export async function purgeOrganization(organizationId: string): Promise<{ collections: number; documents: number; files: number }> {
  const [assets, variants] = await Promise.all([
    MediaAssetModel.find({ organizationId }).select('storageKey').lean(),
    MediaAssetVariantModel.find({ organizationId }).select('storageKey').lean(),
  ]);
  const keys = [...assets, ...variants].map((a) => (a as { storageKey?: string }).storageKey).filter((k): k is string => !!k);
  let files = 0;
  try {
    files = await storageService.deleteObjects(keys);
  } catch (err) {
    // Don't leave database rows pointing at files we failed to delete: stop and retry next run.
    logger.error({ err, organizationId }, 'Failed to delete organization media; purge will retry');
    throw err;
  }

  let documents = 0;
  const models = organizationScopedModels();
  for (const model of models) {
    const result = await model.deleteMany({ organizationId });
    documents += result.deletedCount || 0;
  }
  await OrganizationModel.deleteOne({ _id: organizationId });
  logger.info({ organizationId, collections: models.length, documents, files }, 'Purged deleted organization');
  return { collections: models.length, documents, files };
}

/** Gives the organization a new owner when the only owner leaves, or deletes it if nobody is left. */
async function handOverOwnership(organizationId: string, leavingUserId: string) {
  const others = await OrganizationMembershipModel.find({ organizationId, userId: { $ne: leavingUserId }, status: 'active' })
    .sort({ createdAt: 1 })
    .lean();
  if (others.some((m) => m.orgRole === 'owner')) return 'kept';
  if (others.length === 0) {
    await OrganizationModel.updateOne({ _id: organizationId, deletedAt: null }, { deletedAt: new Date() });
    return 'organization_deleted';
  }
  const heir = others.find((m) => m.orgRole === 'admin') || others[0]!;
  await OrganizationMembershipModel.updateOne({ _id: heir._id }, { orgRole: 'owner' });
  await OrganizationModel.updateOne({ _id: organizationId }, { ownerId: heir.userId });
  await AuditLogModel.create(auditEntry({
    organizationId,
    userId: heir.userId,
    action: 'organization.ownership_transferred',
    resourceType: 'organization',
    resourceId: organizationId,
    metadata: { reason: 'previous owner deleted their account' },
  })).catch(() => undefined);
  return 'transferred';
}

/**
 * Erases a person's account: hands over any organizations they solely own,
 * removes memberships, sessions and devices, and anonymizes the user record
 * (kept so authorship of shared content reads "Deleted user").
 */
export async function eraseUser(userId: string) {
  const ownerships = await OrganizationMembershipModel.find({ userId, orgRole: 'owner', status: 'active' }).lean();
  const outcomes: Record<string, string> = {};
  for (const m of ownerships) outcomes[m.organizationId] = await handOverOwnership(m.organizationId, userId);

  await Promise.all([
    OrganizationMembershipModel.deleteMany({ userId }),
    WorkspaceMembershipModel.deleteMany({ userId }),
    SessionModel.deleteMany({ userId }),
    NotificationDeviceModel.deleteMany({ userId }),
  ]);
  await UserModel.updateOne(
    { _id: userId },
    {
      email: `deleted-${userId}@deleted.invalid`,
      emailVerified: false,
      passwordHash: crypto.randomBytes(32).toString('hex'),
      firstName: 'Deleted',
      lastName: 'user',
      avatar: null,
      mfaEnabled: false,
      mfaSecret: null,
      status: 'deactivated',
      deletedAt: new Date(),
      onboardingMetadata: {},
    }
  );
  return outcomes;
}

/** Runs every deletion whose time has come. Safe to call often; each item is claimed before it runs. */
export async function runDueDeletions(now = new Date()) {
  const summary = { accounts: 0, organizations: 0, failed: 0 };

  for (let i = 0; i < 20; i++) {
    const request = await PrivacyDeletionRequestModel.findOneAndUpdate(
      { status: { $in: ['requested', 'grace_period'] }, scheduledFor: { $lte: now } },
      { status: 'processing' },
      { returnDocument: 'after', sort: { scheduledFor: 1 } }
    );
    if (!request) break;
    try {
      const outcomes = await eraseUser(request.userId);
      await PrivacyDeletionRequestModel.updateOne({ _id: request._id }, { status: 'completed', completedAt: new Date(), $unset: { error: 1 } });
      logger.info({ requestId: String(request._id), outcomes }, 'Completed account deletion');
      summary.accounts++;
    } catch (err) {
      await PrivacyDeletionRequestModel.updateOne({ _id: request._id }, { status: 'failed', error: err instanceof Error ? err.message : String(err) });
      logger.error({ err, requestId: String(request._id) }, 'Account deletion failed');
      summary.failed++;
    }
  }

  const cutoff = new Date(now.getTime() - ORGANIZATION_PURGE_AFTER_DAYS * 86_400_000);
  const orgs = await OrganizationModel.find({ deletedAt: { $ne: null, $lte: cutoff } }).select('_id').limit(5).lean();
  for (const org of orgs) {
    try {
      await purgeOrganization(String(org._id));
      summary.organizations++;
    } catch {
      summary.failed++;
    }
  }
  return summary;
}
