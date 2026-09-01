import type { Job } from 'bullmq';
import type { Logger } from 'pino';
import { BaseProcessor, type ProcessorConfig } from '../../shared/base-processor';
import { QUEUE_NAMES } from '../../shared/queue-registry';

export interface RealtimeNotificationJobPayload {
  userId: string;
  organizationId: string;
  notificationId: string;
  category: string;
  title: string;
  message: string;
  deepLink?: string;
  timestamp: string;
}

export class PublishRealtimeNotificationProcessor extends BaseProcessor<RealtimeNotificationJobPayload> {
  protected readonly queueName = QUEUE_NAMES.REALTIME_NOTIFICATION;
  protected readonly processorName = 'PublishRealtimeNotificationProcessor';

  constructor(logger: Logger, config: ProcessorConfig) {
    super(logger, config);
  }

  protected async process(job: Job<RealtimeNotificationJobPayload>, logger: Logger): Promise<void> {
    const { userId, organizationId, notificationId, title } = job.data;
    logger.info({ userId, organizationId, notificationId, title }, 'Dispatching real-time notification to Redis channel');
  }
}
