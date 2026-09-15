import { Job } from 'bullmq';
import type { Logger } from 'pino';
import { BaseProcessor, type ProcessorConfig } from '../../shared/base-processor';
import { QUEUE_NAMES } from '../../shared/queue-registry';
import { callInternalApi } from '../../shared/internal-api';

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

  protected async process(_job: Job<ProcessWebhookJobPayload>, logger: Logger): Promise<void> {
    logger.info('Processing pending social webhook events into inbox');
    await callInternalApi('/api/v1/internal/engagement/process-webhooks', {
      apiUrl: process.env.API_URL || process.env.INTERNAL_API_URL || 'http://localhost:4000',
      secret: process.env.INTERNAL_WORKER_SECRET || 'dev-internal-worker-secret',
    });
  }
}
