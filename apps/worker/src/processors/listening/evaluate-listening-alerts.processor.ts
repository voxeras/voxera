import type { Job } from 'bullmq';
import type { Logger } from 'pino';
import { BaseProcessor, type ProcessorConfig } from '../../shared/base-processor';
import { QUEUE_NAMES } from '../../shared/queue-registry';
import { callInternalApi } from '../../shared/internal-api';

export interface EvaluateListeningAlertsPayload {
  organizationId: string;
  workspaceId: string;
  queryId: string;
}

export class EvaluateListeningAlertsProcessor extends BaseProcessor<EvaluateListeningAlertsPayload> {
  protected readonly queueName = QUEUE_NAMES.LISTENING_EVALUATOR;
  protected readonly processorName = 'EvaluateListeningAlertsProcessor';

  constructor(logger: Logger, config: ProcessorConfig) {
    super(logger, config);
  }

  protected async process(job: Job<EvaluateListeningAlertsPayload>, logger: Logger): Promise<void> {
    const { organizationId, queryId } = job.data;
    logger.info({ organizationId, queryId }, 'Evaluating listening spike thresholds');
    await callInternalApi('/api/v1/internal/listening/evaluate', {
      apiUrl: process.env.API_URL || process.env.INTERNAL_API_URL || 'http://localhost:4000',
      secret: process.env.INTERNAL_WORKER_SECRET || 'dev-internal-worker-secret',
    });
  }
}
