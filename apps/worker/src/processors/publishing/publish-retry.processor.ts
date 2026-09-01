import { Job } from 'bullmq';
import type { Logger } from 'pino';
import { BaseProcessor, ProcessorConfig } from '../../shared/base-processor';
import { QUEUE_NAMES } from '../../shared/queue-registry';

export interface PublishRetryJobData {
  publicationId: string;
  attemptNumber: number;
  correlationId?: string;
}

export class PublishRetryProcessor extends BaseProcessor<PublishRetryJobData> {
  protected readonly queueName = QUEUE_NAMES.PUBLISH_RETRY;
  protected readonly processorName = 'PublishRetryProcessor';

  constructor(logger: Logger, config: ProcessorConfig) {
    super(logger, config);
  }

  protected async process(job: Job<PublishRetryJobData>, logger: Logger): Promise<void> {
    logger.info({ publicationId: job.data.publicationId }, 'Processing publish retry');
  }
}
