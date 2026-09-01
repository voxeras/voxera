import type { Job } from 'bullmq';
import type { Logger } from 'pino';
import { BaseProcessor, type ProcessorConfig } from '../../shared/base-processor';
import { QUEUE_NAMES } from '../../shared/queue-registry';

export interface SyncAudienceInsightsPayload {
  organizationId: string;
  socialProviderAccountId: string;
  provider: string;
}

export class SyncAudienceInsightsProcessor extends BaseProcessor<SyncAudienceInsightsPayload> {
  protected readonly queueName = QUEUE_NAMES.SOCIAL_SYNC_AUDIENCE;
  protected readonly processorName = 'SyncAudienceInsightsProcessor';

  constructor(logger: Logger, config: ProcessorConfig) {
    super(logger, config);
  }

  protected async process(job: Job<SyncAudienceInsightsPayload>, logger: Logger): Promise<void> {
    const { organizationId, socialProviderAccountId, provider } = job.data;
    logger.info(
      { organizationId, socialProviderAccountId, provider },
      'Executing audience insights sync'
    );
  }
}
