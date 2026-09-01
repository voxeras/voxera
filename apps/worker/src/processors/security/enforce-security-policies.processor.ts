import type { Job } from 'bullmq';
import type { Logger } from 'pino';
import { BaseProcessor, type ProcessorConfig } from '../../shared/base-processor';
import { QUEUE_NAMES } from '../../shared/queue-registry';

export interface EnforceSecurityPoliciesPayload {
  organizationId: string;
  enforceSso?: boolean;
  revokeSessions?: boolean;
}

export class EnforceSecurityPoliciesProcessor extends BaseProcessor<EnforceSecurityPoliciesPayload> {
  protected readonly queueName = QUEUE_NAMES.ACTIVITIES;
  protected readonly processorName = 'EnforceSecurityPoliciesProcessor';

  constructor(logger: Logger, config: ProcessorConfig) {
    super(logger, config);
  }

  protected async process(job: Job<EnforceSecurityPoliciesPayload>, logger: Logger): Promise<void> {
    const { organizationId, revokeSessions } = job.data;
    logger.info({ organizationId, revokeSessions }, 'Enforcing updated enterprise organization security policy');
  }
}
