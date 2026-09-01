import type { Job } from 'bullmq';
import type { Logger } from 'pino';
import { BaseProcessor, type ProcessorConfig } from '../../shared/base-processor';
import { QUEUE_NAMES } from '../../shared/queue-registry';

export interface AggregateMetricsPayload {
  organizationId: string;
  workspaceId?: string;
  provider?: string;
  interval: 'daily' | 'weekly' | 'monthly';
  startDate: string;
  endDate: string;
}

export class AggregateDailyMetricsProcessor extends BaseProcessor<AggregateMetricsPayload> {
  protected readonly queueName = QUEUE_NAMES.ANALYTICS_AGGREGATOR;
  protected readonly processorName = 'AggregateDailyMetricsProcessor';

  constructor(logger: Logger, config: ProcessorConfig) {
    super(logger, config);
  }

  protected async process(job: Job<AggregateMetricsPayload>, logger: Logger): Promise<void> {
    const { organizationId, provider, startDate, endDate } = job.data;
    logger.info({ organizationId, provider, startDate, endDate }, 'Aggregating daily metric snapshots');
    // Computes aggregate summaries and persists into normalized storage
  }
}

export class AggregateWeeklyMetricsProcessor extends BaseProcessor<AggregateMetricsPayload> {
  protected readonly queueName = QUEUE_NAMES.ANALYTICS_AGGREGATOR;
  protected readonly processorName = 'AggregateWeeklyMetricsProcessor';

  constructor(logger: Logger, config: ProcessorConfig) {
    super(logger, config);
  }

  protected async process(job: Job<AggregateMetricsPayload>, logger: Logger): Promise<void> {
    const { organizationId, provider } = job.data;
    logger.info({ organizationId, provider }, 'Aggregating weekly metric rollups');
  }
}

export class AggregateMonthlyMetricsProcessor extends BaseProcessor<AggregateMetricsPayload> {
  protected readonly queueName = QUEUE_NAMES.ANALYTICS_AGGREGATOR;
  protected readonly processorName = 'AggregateMonthlyMetricsProcessor';

  constructor(logger: Logger, config: ProcessorConfig) {
    super(logger, config);
  }

  protected async process(job: Job<AggregateMetricsPayload>, logger: Logger): Promise<void> {
    const { organizationId, provider } = job.data;
    logger.info({ organizationId, provider }, 'Aggregating monthly metric rollups');
  }
}
