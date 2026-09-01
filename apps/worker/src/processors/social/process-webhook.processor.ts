import { Job } from 'bullmq';
import type { Logger } from 'pino';
import { BaseProcessor, type ProcessorConfig } from '../../shared/base-processor';
import { QUEUE_NAMES } from '../../shared/queue-registry';
import mongoose from 'mongoose';
import { EVENT_TYPES } from '@voxera/constants';
import { randomUUID } from 'crypto';

export interface ProcessWebhookJobPayload {
  webhookEventId?: string;
  provider?: string;
}

export class ProcessWebhookProcessor extends BaseProcessor<ProcessWebhookJobPayload> {
  protected readonly queueName = QUEUE_NAMES.SOCIAL_WEBHOOKS;
  protected readonly processorName = 'process-webhook-processor';

  constructor(logger: Logger, config: ProcessorConfig) {
    super(logger, config);
  }

  protected async process(
    job: Job<ProcessWebhookJobPayload>,
    logger: Logger
  ): Promise<void> {
    const { webhookEventId } = job.data;

    const WebhookModel = mongoose.models.social_webhook_event;
    const OutboxModel = mongoose.models.outbox_event;

    if (!WebhookModel) {
      logger.warn('social_webhook_event model not registered in Mongoose');
      return;
    }

    const query: any = { processingStatus: 'pending' };
    if (webhookEventId) {
      query._id = webhookEventId;
    }

    const events = await WebhookModel.find(query).limit(100);
    logger.info({ count: events.length }, 'Processing pending webhook events');

    for (const evt of events) {
      try {
        evt.processingStatus = 'processing';
        await evt.save();

        logger.info(
          { eventId: evt._id, provider: evt.provider, eventType: evt.eventType },
          'Processing webhook event'
        );

        // Process domain event logic (e.g. routing to social inbox, analytics, etc.)
        evt.processingStatus = 'processed';
        evt.processedAt = new Date();
        await evt.save();

        if (OutboxModel) {
          await OutboxModel.create({
            eventType: EVENT_TYPES.SOCIAL.WEBHOOK_PROCESSED,
            payload: {
              webhookEventId: evt._id.toString(),
              provider: evt.provider,
              eventType: evt.eventType,
              organizationId: evt.organizationId,
            },
            metadata: {
              eventId: randomUUID(),
              correlationId: randomUUID(),
              causationId: null,
              source: 'process-webhook-processor',
              organizationId: evt.organizationId || 'system',
              timestamp: new Date(),
            },
            deliveryStatus: 'pending',
          });
        }
      } catch (err: any) {
        logger.error(
          { eventId: evt._id, error: err.message },
          'Failed to process webhook event'
        );
        evt.processingStatus = 'failed';
        evt.retryCount = (evt.retryCount || 0) + 1;
        await evt.save();
      }
    }
  }
}
