import { NotificationModel } from '@voxera/db/models/notification.model';
import { NotificationPreferencesModel } from '@voxera/db/models/notification-preferences.model';
import { redisPubSubService } from './redis-pubsub.service';
import { registerDevice, sendPushToUser } from './push.service';

export interface CreateNotificationInput {
  organizationId: string;
  userId: string;
  category: 'publication' | 'approval' | 'inbox' | 'listening' | 'automation' | 'system' | 'billing';
  title: string;
  message: string;
  deepLink?: string;
  metadata?: Record<string, unknown>;
}

export class NotificationService {
  /**
   * Persist a notification and broadcast it to the user in real time.
   * Persistence always precedes real-time delivery; if real-time delivery
   * fails or Redis is unavailable, the notification is still safely stored.
   */
  public async createAndPublish(input: CreateNotificationInput) {
    const doc = await NotificationModel.create({
      organizationId: input.organizationId,
      userId: input.userId,
      category: input.category,
      title: input.title,
      message: input.message,
      read: false,
      deepLink: input.deepLink,
      metadata: input.metadata,
    });

    const payload = {
      id: doc._id.toString(),
      category: doc.category,
      title: doc.title,
      message: doc.message,
      read: doc.read,
      deepLink: doc.deepLink,
      createdAt: doc.createdAt.toISOString(),
    };

    // Broadcast in real time (fire-and-forget: does not block or fail creation)
    void redisPubSubService.publishToUser(
      input.userId,
      'notification:created',
      payload,
      input.organizationId
    );
    void sendPushToUser(input.userId, {
      title: input.title,
      body: input.message,
      category: input.category,
      notificationId: payload.id,
      organizationId: input.organizationId,
      metadata: input.metadata,
    }).catch(() => undefined);

    return payload;
  }

  public async registerDevice(userId: string, token: string, platform: string) {
    return registerDevice(userId, token, platform);
  }

  public async listNotifications(
    organizationId: string | undefined,
    userId: string,
    filters?: { category?: string; unreadOnly?: boolean }
  ) {
    const query: any = { userId, deletedAt: null };
    if (organizationId) query.organizationId = organizationId;
    if (filters?.category && filters.category !== 'all') query.category = filters.category;
    if (filters?.unreadOnly) query.read = false;

    const notifications = await NotificationModel.find(query).sort({ createdAt: -1 }).limit(50);

    return notifications.map((n) => ({
      id: n._id.toString(),
      category: n.category,
      title: n.title,
      message: n.message,
      read: n.read,
      deepLink: n.deepLink,
      createdAt: n.createdAt.toISOString(),
    }));
  }

  public async markAsRead(organizationId: string | undefined, userId: string, notificationId: string) {
    const query: any = { _id: notificationId, userId };
    if (organizationId) query.organizationId = organizationId;
    await NotificationModel.updateOne(
      query,
      { $set: { read: true } }
    );
    return { success: true };
  }

  public async markAllAsRead(organizationId: string | undefined, userId: string) {
    const query: any = { userId, read: false };
    if (organizationId) query.organizationId = organizationId;
    await NotificationModel.updateMany(
      query,
      { $set: { read: true } }
    );
    return { success: true };
  }

  public async getUnreadCount(organizationId: string | undefined, userId: string) {
    const query: any = {
      userId,
      read: false,
      deletedAt: null,
    };
    if (organizationId) query.organizationId = organizationId;
    const count = await NotificationModel.countDocuments(query);
    return { count };
  }

  public async getPreferences(organizationId: string | undefined, userId: string) {
    const query: any = { userId, deletedAt: null };
    if (organizationId) query.organizationId = organizationId;
    let prefs = await NotificationPreferencesModel.findOne(query);
    if (!prefs) {
      prefs = await NotificationPreferencesModel.create({
        organizationId: organizationId || 'default',
        userId,
        emailNotifications: true,
        inAppNotifications: true,
      });
    }
    return prefs;
  }

  public async updatePreferences(organizationId: string | undefined, userId: string, updates: any) {
    const query: any = { userId };
    if (organizationId) query.organizationId = organizationId;
    const prefs = await NotificationPreferencesModel.findOneAndUpdate(
      query,
      { $set: updates },
      { upsert: true, returnDocument: 'after' }
    );
    return prefs;
  }
}
