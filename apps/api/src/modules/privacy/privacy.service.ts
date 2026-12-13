import { PrivacyExportRequestModel } from '@voxera/db/models/privacy-export-request.model';
import { PrivacyDeletionRequestModel } from '@voxera/db/models/privacy-deletion-request.model';
import { AuditLogModel } from '@voxera/db/models/audit-log.model';
import { auditEntry } from '../audit/audit-entry';
import { NotFoundError } from '../../common/errors';
import { enqueueJob } from '../../common/services/job-queue';
import { QUEUE_NAMES } from '@voxera/constants';

export class PrivacyService {
  /**
   * Initiates an asynchronous GDPR/CCPA data export request.
   */
  public async requestDataExport(userId: string, organizationId: string) {
    const expiresAt = new Date(Date.now() + 7 * 86400 * 1000); // 7 days download window

    const exportDoc = await PrivacyExportRequestModel.create({
      userId,
      organizationId,
      status: 'requested',
      expiresAt,
      requestedAt: new Date(),
    });
    await enqueueJob(
      QUEUE_NAMES.PRIVACY_EXPORT,
      { exportId: exportDoc._id.toString(), userId, organizationId },
      'privacy-export'
    );

    // Record audit trail
    await AuditLogModel.create(auditEntry({
      organizationId,
      userId,
      action: 'privacy.export_requested',
      resourceType: 'privacy',
      resourceId: exportDoc._id.toString(),
      metadata: { expiresAt: expiresAt.toISOString() },
    })).catch(() => {});

    return {
      exportId: exportDoc._id.toString(),
      status: exportDoc.status,
      downloadUrl: exportDoc.downloadUrl,
      expiresAt: exportDoc.expiresAt?.toISOString(),
      message: 'The archive is being built. Download appears when storage finishes the file.',
    };
  }

  /**
   * Retrieves the status of a specific data export request.
   */
  public async getExportStatus(userId: string, exportId: string) {
    const doc = await PrivacyExportRequestModel.findOne({ _id: exportId, userId });
    if (!doc) {
      throw new NotFoundError('Data export request not found');
    }

    return {
      exportId: doc._id.toString(),
      status: doc.status,
      downloadUrl: doc.downloadUrl,
      fileSizeBytes: doc.fileSizeBytes,
      expiresAt: doc.expiresAt?.toISOString(),
      requestedAt: doc.requestedAt.toISOString(),
    };
  }

  /**
   * Requests permanent account deletion with a 30-day grace period.
   */
  public async requestAccountDeletion(userId: string, organizationId: string, reason?: string) {
    // Check if an active request already exists
    const existing = await PrivacyDeletionRequestModel.findOne({
      userId,
      status: { $in: ['requested', 'grace_period'] },
    });

    if (existing) {
      return {
        requestId: existing._id.toString(),
        status: existing.status,
        gracePeriodEndsAt: existing.gracePeriodEndsAt.toISOString(),
        message: 'A deletion request is already pending.',
      };
    }

    const now = Date.now();
    const gracePeriodEndsAt = new Date(now + 30 * 86400 * 1000); // 30-day grace period

    const deletionDoc = await PrivacyDeletionRequestModel.create({
      userId,
      organizationId,
      status: 'grace_period',
      gracePeriodEndsAt,
      scheduledFor: gracePeriodEndsAt,
      reason,
      requestedAt: new Date(),
    });

    // Record audit trail
    await AuditLogModel.create(auditEntry({
      organizationId,
      userId,
      action: 'privacy.deletion_requested',
      resourceType: 'privacy',
      resourceId: deletionDoc._id.toString(),
      metadata: { gracePeriodEndsAt: gracePeriodEndsAt.toISOString(), reason },
    })).catch(() => {});

    return {
      requestId: deletionDoc._id.toString(),
      status: deletionDoc.status,
      gracePeriodEndsAt: deletionDoc.gracePeriodEndsAt.toISOString(),
      message: 'Your account deletion request has been scheduled with a 30-day grace period. You may cancel at any time before this date.',
    };
  }

  /** The person's pending deletion request, if any, so the app can show it and offer to cancel. */
  public async getPendingDeletion(userId: string) {
    const doc = await PrivacyDeletionRequestModel.findOne({ userId, status: { $in: ['requested', 'grace_period'] } }).sort({ createdAt: -1 });
    return doc ? { requestId: doc._id.toString(), status: doc.status, gracePeriodEndsAt: doc.gracePeriodEndsAt.toISOString() } : null;
  }

  /**
   * Cancels a pending deletion request during the grace period.
   */
  public async cancelDeletionRequest(userId: string, requestId: string) {
    const doc = await PrivacyDeletionRequestModel.findOne({
      _id: requestId,
      userId,
      status: { $in: ['requested', 'grace_period'] },
    });

    if (!doc) {
      throw new NotFoundError('Active deletion request not found or grace period has elapsed');
    }

    doc.status = 'cancelled';
    doc.cancelledAt = new Date();
    await doc.save();

    await AuditLogModel.create(auditEntry({
      organizationId: doc.organizationId,
      userId,
      action: 'privacy.deletion_cancelled',
      resourceType: 'privacy',
      resourceId: doc._id.toString(),
    })).catch(() => {});

    return {
      success: true,
      message: 'Account deletion request has been successfully cancelled.',
    };
  }
}

export const privacyService = new PrivacyService();
