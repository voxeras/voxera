import { SocialWebhookEventModel } from '@voxera/db/models/social-webhook-event.model';
import { SocialProviderAccountModel } from '@voxera/db/models/social-provider-account.model';
import { OutboxEventModel } from '@voxera/db/models/outbox-event.model';
import { providerRegistry, ProviderRegistry } from '../provider-registry.service';
import { inboxIngestService } from '../../inbox/inbox-ingest.service';
import { EVENT_TYPES } from '@voxera/constants';
import { SocialWebhookSignatureInvalidError } from '@voxera/social';
import type {
  WebhookVerificationParams,
  WebhookVerificationResult,
  NormalizedWebhookEvent,
} from '@voxera/social';
import { randomUUID } from 'crypto';
import type { SocialProviderType } from '@voxera/types';

export class SocialWebhookService {
  constructor(private readonly registry: ProviderRegistry = providerRegistry) {}

  /**
   * Verifies incoming webhook challenge/subscription (e.g., Meta hub.challenge).
   */
  async handleVerification(
    provider: string,
    params: WebhookVerificationParams
  ): Promise<WebhookVerificationResult> {
    const adapter = this.registry.get(provider);
    if (!adapter.verifyWebhook) {
      return { isValid: true };
    }
    return adapter.verifyWebhook(params);
  }

  /**
   * Validates webhook signature, normalizes events, and persists them for asynchronous worker processing.
   */
  async handlePayload(
    provider: string,
    params: WebhookVerificationParams,
    payload: any
  ): Promise<{ received: number; eventIds: string[] }> {
    const adapter = this.registry.get(provider);

    // 1. Signature Verification
    if (adapter.verifyWebhook) {
      const verification = await adapter.verifyWebhook(params);
      if (!verification.isValid) {
        throw new SocialWebhookSignatureInvalidError(
          verification.error || `Invalid webhook signature for ${provider}`
        );
      }
    }

    // 2. Event Parsing
    let normalizedEvents: NormalizedWebhookEvent[] = [];
    if (adapter.parseWebhookEvent) {
      normalizedEvents = await adapter.parseWebhookEvent(payload, params.rawBody);
    } else {
      normalizedEvents = [
        {
          provider: adapter.provider,
          providerEventId: randomUUID(),
          eventType: `${provider}.webhook`,
          timestamp: new Date(),
          payload: payload || {},
        },
      ];
    }

    const eventIds: string[] = [];

    for (const event of normalizedEvents) {
      // Resolve organizationId if account ID is known
      let organizationId: string | null = null;
      if (event.providerAccountId) {
        const related =
          event.provider === 'facebook' ||
          event.provider === 'instagram' ||
          event.provider === 'meta'
            ? ['facebook', 'instagram', 'meta']
            : [event.provider];
        const account = await SocialProviderAccountModel.findOne({
          provider: { $in: related as SocialProviderType[] },
          providerAccountId: event.providerAccountId,
          deletedAt: null,
        });
        if (account) {
          organizationId = account.organizationId;
        }
      }

      // Persist to webhook events collection
      const doc = await SocialWebhookEventModel.findOneAndUpdate(
        {
          provider: event.provider,
          providerEventId: event.providerEventId,
        },
        {
          provider: event.provider,
          providerEventId: event.providerEventId,
          socialProviderAccountId: event.providerAccountId || null,
          organizationId,
          eventType: event.eventType,
          payload: event.payload,
          processingStatus: 'pending',
          receivedAt: event.timestamp || new Date(),
        },
        { upsert: true, returnDocument: 'after' }
      );

      eventIds.push(doc._id.toString());

      try {
        await inboxIngestService.ingestNormalizedEvent(event);
        doc.processingStatus = 'processed';
        doc.processedAt = new Date();
        await doc.save();
      } catch {
        // Worker retries pending events if live ingest fails
      }

      // Write transactional outbox event
      await OutboxEventModel.create({
        eventType: EVENT_TYPES.SOCIAL.WEBHOOK_RECEIVED,
        payload: {
          webhookEventId: doc._id.toString(),
          provider: event.provider,
          providerEventId: event.providerEventId,
          eventType: event.eventType,
          organizationId,
        },
        metadata: {
          eventId: randomUUID(),
          correlationId: randomUUID(),
          causationId: null,
          source: 'social-webhook-service',
          organizationId: organizationId || 'system',
          timestamp: new Date(),
        },
        deliveryStatus: 'pending',
      });
    }

    return {
      received: normalizedEvents.length,
      eventIds,
    };
  }
}

export const socialWebhookService = new SocialWebhookService();
