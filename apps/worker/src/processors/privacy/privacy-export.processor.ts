import type { Job } from 'bullmq';
import type { Logger } from 'pino';
import { BaseProcessor, type ProcessorConfig } from '../../shared/base-processor';
import { QUEUE_NAMES } from '../../shared/queue-registry';
import { callInternalApi } from '../../shared/internal-api';

export interface PrivacyExportPayload {
  exportId: string;
  userId: string;
  organizationId: string;
}

export class PrivacyExportProcessor extends BaseProcessor<PrivacyExportPayload> {
  protected readonly queueName = QUEUE_NAMES.PRIVACY_EXPORT;
  protected readonly processorName = 'PrivacyExportProcessor';

  constructor(logger: Logger, config: ProcessorConfig) {
    super(logger, config);
  }

  protected async process(job: Job<PrivacyExportPayload>, logger: Logger): Promise<void> {
    logger.info({ exportId: job.data.exportId }, 'Building privacy export archive');
    await callInternalApi(`/api/v1/internal/privacy/exports/${job.data.exportId}/process`, {
      apiUrl: process.env.API_URL || process.env.INTERNAL_API_URL || 'http://localhost:4000',
      secret: process.env.INTERNAL_WORKER_SECRET || 'dev-internal-worker-secret',
    });
  }
}
