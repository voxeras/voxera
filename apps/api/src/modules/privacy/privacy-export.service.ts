import { PrivacyExportRequestModel } from '../../database/models/privacy-export-request.model';
import { UserModel } from '../../database/models/user.model';
import { NotificationModel } from '../../database/models/notification.model';
import { SocialConversationModel } from '../../database/models/social-conversation.model';
import { SocialMessageModel } from '../../database/models/social-message.model';
import { AuditLogModel } from '../../database/models/audit-log.model';
import { storageService } from '../../common/services/storage.service';
import { zipStore } from '../../common/utils/store-zip';

function jsonFile(name: string, value: unknown) {
  return { name, data: Buffer.from(JSON.stringify(value, null, 2), 'utf8') };
}

export async function processPrivacyExport(exportId: string) {
  const request = await PrivacyExportRequestModel.findById(exportId);
  if (!request) throw new Error('Export request not found');

  request.status = 'processing';
  await request.save();

  if (!storageService.isConfigured()) {
    request.status = 'failed';
    request.error = 'File storage is not configured.';
    await request.save();
    return { status: 'failed', reason: request.error };
  }

  try {
    const user = await UserModel.findById(request.userId).lean();
    const notifications = await NotificationModel.find({ userId: request.userId }).limit(500).lean();
    const conversations = await SocialConversationModel.find({
      organizationId: request.organizationId,
      assignedToUserId: request.userId,
      deletedAt: null,
    })
      .limit(200)
      .lean();
    const conversationIds = conversations.map((row) => row._id.toString());
    const messages = conversationIds.length
      ? await SocialMessageModel.find({
          conversationId: { $in: conversationIds },
          deletedAt: null,
        })
          .limit(2000)
          .lean()
      : [];
    const audit = await AuditLogModel.find({
      organizationId: request.organizationId,
      'actor.id': request.userId,
    })
      .limit(500)
      .lean();

    const archive = zipStore([
      jsonFile('profile.json', {
        id: user?._id?.toString() || request.userId,
        email: user?.email || null,
        firstName: user?.firstName || null,
        lastName: user?.lastName || null,
        timezone: user?.timezone || null,
        locale: user?.locale || null,
      }),
      jsonFile(
        'notifications.json',
        notifications.map((row) => ({
          id: row._id.toString(),
          title: row.title,
          message: row.message,
          category: row.category,
          createdAt: row.createdAt,
        }))
      ),
      jsonFile(
        'conversations.json',
        conversations.map((row) => ({
          id: row._id.toString(),
          provider: row.provider,
          customer: row.customer,
          lastMessageText: row.lastMessageText,
          lastMessageAt: row.lastMessageAt,
          status: row.status,
        }))
      ),
      jsonFile(
        'messages.json',
        messages.map((row) => ({
          id: row._id.toString(),
          conversationId: row.conversationId,
          content: row.content,
          direction: row.direction,
          sentAt: row.sentAt,
        }))
      ),
      jsonFile(
        'audit.json',
        audit.map((row) => ({
          id: row._id.toString(),
          action: row.action,
          resourceType: row.resourceType,
          createdAt: row.createdAt,
        }))
      ),
    ]);

    const storageKey = storageService.generateStorageKey(
      request.organizationId,
      request.userId,
      `privacy-export-${request._id.toString()}.zip`
    );
    const uploaded = await storageService.uploadObject(storageKey, archive, 'application/zip');
    request.status = 'completed';
    request.downloadUrl = uploaded.url;
    request.fileSizeBytes = uploaded.bytes;
    request.completedAt = new Date();
    request.error = undefined;
    await request.save();
    return { status: 'completed', downloadUrl: uploaded.url, fileSizeBytes: uploaded.bytes };
  } catch (error) {
    request.status = 'failed';
    request.error = error instanceof Error ? error.message : 'Export failed';
    await request.save();
    throw error;
  }
}
