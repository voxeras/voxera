import crypto from 'crypto';
import type { Job } from 'bullmq';
import type { Logger } from 'pino';
import { BaseProcessor, type ProcessorConfig } from '../../shared/base-processor';
import { QUEUE_NAMES } from '../../shared/queue-registry';

export interface DeliverWebhookPayload {
  organizationId: string;
  endpointId: string;
  url: string;
  secret: string;
  eventId: string;
  eventType: string;
  payload: Record<string, unknown>;
}

export class DeliverWebhookProcessor extends BaseProcessor<DeliverWebhookPayload> {
  protected readonly queueName = QUEUE_NAMES.WEBHOOK_DELIVERY;
  protected readonly processorName = 'DeliverWebhookProcessor';

  constructor(logger: Logger, config: ProcessorConfig) {
    super(logger, config);
  }

  protected async process(job: Job<DeliverWebhookPayload>, logger: Logger): Promise<void> {
    const { url, secret, eventType, payload, eventId } = job.data;
    const bodyString = JSON.stringify({ eventId, eventType, payload, timestamp: Date.now() });

    // Compute HMAC signature
    const signature = crypto.createHmac('sha256', secret).update(bodyString).digest('hex');

    logger.info({ url, eventType, signaturePrefix: signature.slice(0, 8) }, 'Delivering webhook payload');
  }
}
