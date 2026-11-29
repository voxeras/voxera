import { Job } from 'bullmq';
import type { Logger } from 'pino';
import { BaseProcessor, ProcessorConfig } from '../../shared/base-processor';
import { QUEUE_NAMES } from '../../shared/queue-registry';
import { callInternalApi, internalWorkerSecret } from '../../shared/internal-api';

export interface SchedulerJobData {
  triggerSource?: string;
}

export class SchedulerProcessor extends BaseProcessor<SchedulerJobData> {
  protected readonly queueName = QUEUE_NAMES.SCHEDULER;
  protected readonly processorName = 'SchedulerProcessor';

  constructor(logger: Logger, config: ProcessorConfig) {
    super(logger, config);
  }

  protected async process(job: Job<SchedulerJobData>, logger: Logger): Promise<void> {
    if (job.name === 'listening-weekly-digests') {
      await callInternalApi('/api/v1/internal/listening/weekly-digests', {
        apiUrl: process.env.API_URL || process.env.INTERNAL_API_URL || 'http://localhost:4000',
        secret: internalWorkerSecret(),
      });
      return;
    }
    if (job.name === 'inbox-sla-check') {
      await callInternalApi('/api/v1/internal/inbox/sla-check', {
        apiUrl: process.env.API_URL || process.env.INTERNAL_API_URL || 'http://localhost:4000',
        secret: internalWorkerSecret(),
      });
      return;
    }
    if (job.name === 'sync-reviews') {
      logger.info('Syncing Google Business and Facebook reviews');
      await callInternalApi('/api/v1/internal/reviews/sync', {
        apiUrl: process.env.API_URL || process.env.INTERNAL_API_URL || 'http://localhost:4000',
        secret: internalWorkerSecret(),
      });
      return;
    }
    if (job.name === 'vendor-tick') {
      await callInternalApi('/api/v1/internal/vendors/tick', {
        apiUrl: process.env.API_URL || process.env.INTERNAL_API_URL || 'http://localhost:4000',
        secret: internalWorkerSecret(),
      });
      return;
    }
    if (job.name === 'sync-ad-insights') {
      logger.info('Refreshing ad campaign spend and results');
      await callInternalApi('/api/v1/internal/ads/sync-insights', {
        apiUrl: process.env.API_URL || process.env.INTERNAL_API_URL || 'http://localhost:4000',
        secret: internalWorkerSecret(),
      });
      return;
    }
    if (job.name === 'run-privacy-deletions') {
      logger.info('Running due account deletions and organization purges');
      await callInternalApi('/api/v1/internal/privacy/run-deletions', {
        apiUrl: process.env.API_URL || process.env.INTERNAL_API_URL || 'http://localhost:4000',
        secret: internalWorkerSecret(),
      });
      return;
    }
    logger.info('Scheduler processor scanning for due publications');
    await callInternalApi('/api/v1/internal/publications/dispatch-due', {
      apiUrl: process.env.API_URL || process.env.INTERNAL_API_URL || 'http://localhost:4000',
      secret: internalWorkerSecret(),
    });
  }
}
