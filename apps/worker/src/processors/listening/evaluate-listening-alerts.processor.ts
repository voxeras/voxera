import type { Job } from 'bullmq';
import type { Logger } from 'pino';
import { BaseProcessor, type ProcessorConfig } from '../../shared/base-processor';
import { QUEUE_NAMES } from '../../shared/queue-registry';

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
  }
}
