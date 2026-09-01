import type { Job } from 'bullmq';
import type { Logger } from 'pino';
import { BaseProcessor, type ProcessorConfig } from '../../shared/base-processor';
import { QUEUE_NAMES } from '../../shared/queue-registry';

export interface ExecuteAutomationPayload {
  organizationId: string;
  workspaceId?: string;
  triggerEvent: string;
  payload: Record<string, unknown>;
  correlationId?: string;
}

export class ExecuteAutomationProcessor extends BaseProcessor<ExecuteAutomationPayload> {
  protected readonly queueName = QUEUE_NAMES.AUTOMATIONS;
  protected readonly processorName = 'ExecuteAutomationProcessor';

  constructor(logger: Logger, config: ProcessorConfig) {
    super(logger, config);
  }

  protected async process(job: Job<ExecuteAutomationPayload>, logger: Logger): Promise<void> {
    const { organizationId, triggerEvent, payload } = job.data;
    logger.info({ organizationId, triggerEvent, payloadKeys: Object.keys(payload || {}) }, 'Evaluating automation workflows');
  }
}
