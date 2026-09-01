import { Job } from 'bullmq';
import type { Logger } from 'pino';
import { BaseProcessor, ProcessorConfig } from '../../shared/base-processor';
import { QUEUE_NAMES } from '../../shared/queue-registry';

export interface SchedulerJobData {
  triggerSource?: string;
}

export class SchedulerProcessor extends BaseProcessor<SchedulerJobData> {
  protected readonly queueName = QUEUE_NAMES.SCHEDULER;
  protected readonly processorName = 'SchedulerProcessor';

  constructor(logger: Logger, config: ProcessorConfig) {
    super(logger, config);
  }

  protected async process(_job: Job<SchedulerJobData>, logger: Logger): Promise<void> {
    logger.info('Scheduler processor scanning for due publications');
  }
}
