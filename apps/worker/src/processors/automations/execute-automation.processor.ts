import type { Job } from 'bullmq';
import type { Logger } from 'pino';
import { BaseProcessor, type ProcessorConfig } from '../../shared/base-processor';
import { QUEUE_NAMES } from '../../shared/queue-registry';
import { callInternalApi } from '../../shared/internal-api';

export interface ExecuteAutomationPayload {
  organizationId: string;
  workspaceId?: string;
  trigger: string;
  triggerEvent?: string;
  payload?: Record<string, unknown>;
  text?: string;
  provider?: string;
  title?: string;
  sentiment?: string;
  conversationId?: string;
  correlationId?: string;
}

export class ExecuteAutomationProcessor extends BaseProcessor<ExecuteAutomationPayload> {
  protected readonly queueName = QUEUE_NAMES.AUTOMATIONS;
  protected readonly processorName = 'ExecuteAutomationProcessor';

  constructor(logger: Logger, config: ProcessorConfig) {
    super(logger, config);
  }

  protected async process(job: Job<ExecuteAutomationPayload>, logger: Logger): Promise<void> {
    const event = {
      ...job.data,
      trigger: job.data.trigger || job.data.triggerEvent,
    };
    logger.info(
      { organizationId: event.organizationId, triggerEvent: event.trigger },
      'Evaluating automation workflows'
    );
    await callInternalApi('/api/v1/internal/automations/run', {
      apiUrl: process.env.API_URL || process.env.INTERNAL_API_URL || 'http://localhost:4000',
      secret: process.env.INTERNAL_WORKER_SECRET || 'dev-internal-worker-secret',
      body: event,
    });
  }
}
