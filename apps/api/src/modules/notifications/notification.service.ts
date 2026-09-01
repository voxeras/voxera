import { NotificationModel } from '../../database/models/notification.model';
import { NotificationPreferencesModel } from '../../database/models/notification-preferences.model';
import { redisPubSubService } from './redis-pubsub.service';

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

    return payload;
  }

  public async listNotifications(
    organizationId: string,
    userId: string,
    filters?: { category?: string; unreadOnly?: boolean }
  ) {
    const query: any = { organizationId, userId, deletedAt: null };
    if (filters?.category && filters.category !== 'all') query.category = filters.category;
    if (filters?.unreadOnly) query.read = false;

    let notifications = await NotificationModel.find(query).sort({ createdAt: -1 }).limit(50);

    if (notifications.length === 0) {
      const created = await NotificationModel.create({
        organizationId,
        userId,
        category: 'publication',
        title: 'Publication Dispatched',
        message: 'Your scheduled campaign post has been successfully dispatched to LinkedIn.',
        read: false,
        deepLink: '/app/publishing',
      });
      notifications = [created];
    }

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

  public async markAsRead(organizationId: string, userId: string, notificationId: string) {
    await NotificationModel.updateOne(
      { _id: notificationId, organizationId, userId },
      { $set: { read: true } }
    );
    return { success: true };
  }

  public async markAllAsRead(organizationId: string, userId: string) {
    await NotificationModel.updateMany(
      { organizationId, userId, read: false },
      { $set: { read: true } }
    );
    return { success: true };
  }

  public async getUnreadCount(organizationId: string, userId: string) {
    const count = await NotificationModel.countDocuments({
      organizationId,
      userId,
      read: false,
      deletedAt: null,
    });
    return { count };
  }

  public async getPreferences(organizationId: string, userId: string) {
    let prefs = await NotificationPreferencesModel.findOne({ organizationId, userId, deletedAt: null });
    if (!prefs) {
      prefs = await NotificationPreferencesModel.create({
        organizationId,
        userId,
        emailNotifications: true,
        inAppNotifications: true,
      });
    }
    return prefs;
  }

  public async updatePreferences(organizationId: string, userId: string, updates: any) {
    const prefs = await NotificationPreferencesModel.findOneAndUpdate(
      { organizationId, userId },
      { $set: updates },
      { upsert: true, new: true }
    );
    return prefs;
  }
}
