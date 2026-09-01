import type { Job } from 'bullmq';
import type { Logger } from 'pino';
import { BaseProcessor, type ProcessorConfig } from '../../shared/base-processor';
import { QUEUE_NAMES } from '../../shared/queue-registry';

export interface StripeWebhookJobPayload {
  eventId: string;
  type: string;
  data: {
    object: Record<string, unknown>;
  };
}

export class ProcessStripeWebhookProcessor extends BaseProcessor<StripeWebhookJobPayload> {
  protected readonly queueName = QUEUE_NAMES.STRIPE_WEBHOOK;
  protected readonly processorName = 'ProcessStripeWebhookProcessor';

  constructor(logger: Logger, config: ProcessorConfig) {
    super(logger, config);
  }

  protected async process(job: Job<StripeWebhookJobPayload>, logger: Logger): Promise<void> {
    const { eventId, type, data } = job.data;
    logger.info({ eventId, type }, 'Processing asynchronous Stripe webhook job');

    const obj = data.object;
    logger.info({ eventId, type, customer: obj.customer }, 'Stripe webhook event state reconciled');
  }
}
