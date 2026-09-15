import { Job } from 'bullmq';
import type { Logger } from 'pino';
import { BaseProcessor, type ProcessorConfig } from '../../shared/base-processor';
import { QUEUE_NAMES } from '../../shared/queue-registry';
import { callInternalApi } from '../../shared/internal-api';

export interface EngagementSyncJobPayload {
  triggerSource?: string;
}

export class EngagementSyncProcessor extends BaseProcessor<EngagementSyncJobPayload> {
  protected readonly queueName = QUEUE_NAMES.SOCIAL_SYNC_METRICS;
  protected readonly processorName = 'engagement-sync-processor';

  constructor(logger: Logger, config: ProcessorConfig) {
    super(logger, config);
  }

  protected async process(_job: Job<EngagementSyncJobPayload>, logger: Logger): Promise<void> {
    logger.info('Syncing YouTube comments and latest Facebook/Instagram/YouTube post insights');
    await callInternalApi('/api/v1/internal/engagement/sync-inbox-and-insights', {
      apiUrl: process.env.API_URL || process.env.INTERNAL_API_URL || 'http://localhost:4000',
      secret: process.env.INTERNAL_WORKER_SECRET || 'dev-internal-worker-secret',
    });
  }
}
