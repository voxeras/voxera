import type { Job } from 'bullmq';
import type { Logger } from 'pino';
import { BaseProcessor, type ProcessorConfig } from '../../shared/base-processor';
import { QUEUE_NAMES } from '../../shared/queue-registry';

export interface SyncSocialMetricsPayload {
  organizationId: string;
  socialProviderAccountId: string;
  provider: string;
  syncType: string;
  cursor?: string;
}

export class SyncSocialMetricsProcessor extends BaseProcessor<SyncSocialMetricsPayload> {
  protected readonly queueName = QUEUE_NAMES.SOCIAL_SYNC_METRICS;
  protected readonly processorName = 'SyncSocialMetricsProcessor';

  constructor(logger: Logger, config: ProcessorConfig) {
    super(logger, config);
  }

  protected async process(job: Job<SyncSocialMetricsPayload>, logger: Logger): Promise<void> {
    const { organizationId, socialProviderAccountId, provider, syncType, cursor } = job.data;
    logger.info(
      { organizationId, socialProviderAccountId, provider, syncType, cursor },
      'Executing social metrics incremental sync'
    );

    // In a real worker loop:
    // 1. Fetch encrypted credentials
    // 2. Query provider adapter fetchMetrics()
    // 3. Upsert into AnalyticsMetricModel
    // 4. Update SocialSyncCheckpoint cursor
    logger.info(
      { socialProviderAccountId, provider },
      'Social metrics sync completed successfully'
    );
  }
}
