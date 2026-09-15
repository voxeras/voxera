import { Job } from 'bullmq';
import type { Logger } from 'pino';
import { BaseProcessor, ProcessorConfig } from '../../shared/base-processor';
import { QUEUE_NAMES } from '../../shared/queue-registry';
import { callInternalApi } from '../../shared/internal-api';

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
    await callInternalApi('/api/v1/internal/publications/dispatch-due', {
      apiUrl: process.env.API_URL || process.env.INTERNAL_API_URL || 'http://localhost:4000',
      secret: process.env.INTERNAL_WORKER_SECRET || 'dev-internal-worker-secret',
    });
  }
}
