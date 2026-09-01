import { Job } from 'bullmq';
import type { Logger } from 'pino';
import { BaseProcessor, ProcessorConfig } from '../../shared/base-processor';
import { QUEUE_NAMES } from '../../shared/queue-registry';

export interface PublishingJobData {
  publicationId: string;
  organizationId: string;
  workspaceId: string;
  provider: string;
  correlationId?: string;
  actorId?: string | null;
}

export class PublishingProcessor extends BaseProcessor<PublishingJobData> {
  protected readonly queueName = QUEUE_NAMES.PUBLISHING;
  protected readonly processorName = 'PublishingProcessor';

  constructor(logger: Logger, config: ProcessorConfig) {
    super(logger, config);
  }

  protected async process(job: Job<PublishingJobData>, logger: Logger): Promise<void> {
    const { publicationId, correlationId } = job.data;
    logger.info({ publicationId, correlationId }, 'Executing publication dispatch job in worker');
  }
}
