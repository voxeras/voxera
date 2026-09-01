import { AiUsageModel } from '../models/ai-usage.model';
import { BillingCustomerModel } from '../models/billing-customer.model';
import { StripeWebhookEventModel } from '../models/stripe-webhook-event.model';
import { SocialSyncCheckpointModel } from '../models/social-sync-checkpoint.model';
import { NotificationModel } from '../models/notification.model';
import { WebhookDeliveryModel } from '../models/webhook-delivery.model';
import { SubscriptionModel } from '../models/subscription.model';
import { QuotaUsageModel } from '../models/quota-usage.model';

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
