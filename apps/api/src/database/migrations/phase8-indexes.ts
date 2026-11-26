import { AiUsageModel } from '@voxera/db/models/ai-usage.model';
import { BillingCustomerModel } from '@voxera/db/models/billing-customer.model';
import { StripeWebhookEventModel } from '@voxera/db/models/stripe-webhook-event.model';
import { SocialSyncCheckpointModel } from '@voxera/db/models/social-sync-checkpoint.model';
import { NotificationModel } from '@voxera/db/models/notification.model';
import { WebhookDeliveryModel } from '@voxera/db/models/webhook-delivery.model';
import { SubscriptionModel } from '@voxera/db/models/subscription.model';
import { QuotaUsageModel } from '@voxera/db/models/quota-usage.model';

/**
 * Ensures all Phase 8 indexes are cleanly created across MongoDB collections.
 * Safe to run multiple times (idempotent).
 */
export async function ensurePhase8Indexes(): Promise<void> {
  // AiUsage indexes
  await AiUsageModel.collection.createIndex({ organizationId: 1, createdAt: -1 });
  await AiUsageModel.collection.createIndex({ organizationId: 1, status: 1 });
  await AiUsageModel.collection.createIndex({ requestId: 1 });

  // BillingCustomer indexes
  await BillingCustomerModel.collection.createIndex(
    { organizationId: 1, provider: 1 },
    { unique: true }
  );
  await BillingCustomerModel.collection.createIndex(
    { providerCustomerId: 1 },
    { unique: true }
  );

  // StripeWebhookEvent indexes
  await StripeWebhookEventModel.collection.createIndex(
    { eventId: 1 },
    { unique: true }
  );
  await StripeWebhookEventModel.collection.createIndex({ processed: 1, createdAt: -1 });

  // SocialSyncCheckpoint indexes
  await SocialSyncCheckpointModel.collection.createIndex(
    { socialProviderAccountId: 1, syncType: 1 },
    { unique: true }
  );
  await SocialSyncCheckpointModel.collection.createIndex({ organizationId: 1, status: 1 });

  // Notifications indexes
  await NotificationModel.collection.createIndex({ organizationId: 1, userId: 1, read: 1 });
  await NotificationModel.collection.createIndex({ userId: 1, createdAt: -1 });

  // Webhook deliveries
  await WebhookDeliveryModel.collection.createIndex({ endpointId: 1, status: 1 });
  await WebhookDeliveryModel.collection.createIndex({ organizationId: 1, createdAt: -1 });

  // Subscriptions & Quotas
  await SubscriptionModel.collection.createIndex({ organizationId: 1, status: 1 });
  await QuotaUsageModel.collection.createIndex({ organizationId: 1, periodMonth: 1 }, { unique: true });
}
