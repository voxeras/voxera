import { Job } from 'bullmq';
import type { Logger } from 'pino';
import { BaseProcessor, ProcessorConfig } from '../../shared/base-processor';
import { QUEUE_NAMES } from '../../shared/queue-registry';

export interface PublishReconciliationJobData {
  publicationId: string;
  attemptId: string;
}

export class PublishReconciliationProcessor extends BaseProcessor<PublishReconciliationJobData> {
  protected readonly queueName = QUEUE_NAMES.PUBLISH_RECONCILIATION;
  protected readonly processorName = 'PublishReconciliationProcessor';

  constructor(logger: Logger, config: ProcessorConfig) {
    super(logger, config);
  }

  protected async process(job: Job<PublishReconciliationJobData>, logger: Logger): Promise<void> {
    logger.info({ publicationId: job.data.publicationId }, 'Processing publish reconciliation');
  }
}
