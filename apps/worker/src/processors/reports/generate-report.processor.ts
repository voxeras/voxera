import type { Job } from 'bullmq';
import type { Logger } from 'pino';
import { BaseProcessor, type ProcessorConfig } from '../../shared/base-processor';
import { QUEUE_NAMES } from '../../shared/queue-registry';
import { callInternalApi } from '../../shared/internal-api';

export interface GenerateReportPayload {
  organizationId: string;
  workspaceId: string;
  reportId: string;
  scheduleId?: string;
  recipients: string[];
  format: string;
}

export class GenerateReportProcessor extends BaseProcessor<GenerateReportPayload> {
  protected readonly queueName = QUEUE_NAMES.REPORTS_DELIVERY;
  protected readonly processorName = 'GenerateReportProcessor';

  constructor(logger: Logger, config: ProcessorConfig) {
    super(logger, config);
  }

  protected async process(job: Job<GenerateReportPayload>, logger: Logger): Promise<void> {
    const { organizationId, reportId, recipients, format } = job.data;
    logger.info({ organizationId, reportId, recipients, format }, 'Generating scheduled analytical report');
    await callInternalApi('/api/v1/internal/reports/generate', {
      apiUrl: process.env.API_URL || process.env.INTERNAL_API_URL || 'http://localhost:4000',
      secret: process.env.INTERNAL_WORKER_SECRET || 'dev-internal-worker-secret',
      body: job.data,
    });
  }
}
