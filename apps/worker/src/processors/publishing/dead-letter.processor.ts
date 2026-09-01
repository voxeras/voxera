import { Job } from 'bullmq';
import type { Logger } from 'pino';
import { BaseProcessor, ProcessorConfig } from '../../shared/base-processor';
import { QUEUE_NAMES } from '../../shared/queue-registry';

export interface DeadLetterJobData {
  publicationId: string;
  attemptId: string;
  error?: Record<string, unknown>;
}

export class DeadLetterProcessor extends BaseProcessor<DeadLetterJobData> {
  protected readonly queueName = QUEUE_NAMES.DEAD_LETTER;
  protected readonly processorName = 'DeadLetterProcessor';

  constructor(logger: Logger, config: ProcessorConfig) {
    super(logger, config);
  }

  protected async process(job: Job<DeadLetterJobData>, logger: Logger): Promise<void> {
    logger.warn(
      { publicationId: job.data.publicationId, attemptId: job.data.attemptId },
      'Publication permanently failed, logged to dead-letter queue'
    );
  }
}
