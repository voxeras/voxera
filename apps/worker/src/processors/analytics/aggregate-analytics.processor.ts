import type { Job } from 'bullmq';
import type { Logger } from 'pino';
import { BaseProcessor, type ProcessorConfig } from '../../shared/base-processor';
import { QUEUE_NAMES } from '../../shared/queue-registry';

export interface AggregateAnalyticsPayload {
  organizationId: string;
  workspaceId: string;
  periodKey: string;
  provider?: string;
}

export class AggregateAnalyticsProcessor extends BaseProcessor<AggregateAnalyticsPayload> {
  protected readonly queueName = QUEUE_NAMES.ANALYTICS_AGGREGATOR;
  protected readonly processorName = 'AggregateAnalyticsProcessor';

  constructor(logger: Logger, config: ProcessorConfig) {
    super(logger, config);
  }

  protected async process(job: Job<AggregateAnalyticsPayload>, logger: Logger): Promise<void> {
    const { organizationId, workspaceId, periodKey } = job.data;
    logger.info({ organizationId, workspaceId, periodKey }, 'Aggregating daily analytics rollups');
  }
}
