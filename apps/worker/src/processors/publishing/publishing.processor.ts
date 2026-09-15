import { Job } from 'bullmq';
import type { Logger } from 'pino';
import { BaseProcessor, ProcessorConfig } from '../../shared/base-processor';
import { QUEUE_NAMES } from '../../shared/queue-registry';
import { callInternalApi } from '../../shared/internal-api';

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
    await callInternalApi(`/api/v1/internal/publications/${publicationId}/execute`, {
      apiUrl: process.env.API_URL || process.env.INTERNAL_API_URL || 'http://localhost:4000',
      secret: process.env.INTERNAL_WORKER_SECRET || 'dev-internal-worker-secret',
    });
  }
}
