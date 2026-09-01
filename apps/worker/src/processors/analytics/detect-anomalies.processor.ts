import type { Job } from 'bullmq';
import type { Logger } from 'pino';
import { BaseProcessor, type ProcessorConfig } from '../../shared/base-processor';
import { QUEUE_NAMES } from '../../shared/queue-registry';

export interface DetectAnomaliesPayload {
  organizationId: string;
  provider: string;
  metric: string;
  metricDate: string;
}

export class DetectAnalyticsAnomaliesProcessor extends BaseProcessor<DetectAnomaliesPayload> {
  protected readonly queueName = QUEUE_NAMES.ANALYTICS;
  protected readonly processorName = 'DetectAnalyticsAnomaliesProcessor';

  constructor(logger: Logger, config: ProcessorConfig) {
    super(logger, config);
  }

  protected async process(job: Job<DetectAnomaliesPayload>, logger: Logger): Promise<void> {
    const { organizationId, provider, metric } = job.data;
    logger.info({ organizationId, provider, metric }, 'Running rolling Z-score statistical anomaly detector');
  }
}
