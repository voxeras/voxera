import type { Job } from 'bullmq';
import type { Logger } from 'pino';
import { BaseProcessor, type ProcessorConfig } from '../../shared/base-processor';
import { QUEUE_NAMES } from '../../shared/queue-registry';

export interface GenerateReportPayload {
  organizationId: string;
  workspaceId: string;
  reportId: string;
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
  }
}
