import type { Job } from 'bullmq';
import type { Logger } from 'pino';
import { BaseProcessor, type ProcessorConfig } from '../../shared/base-processor';
import { QUEUE_NAMES } from '../../shared/queue-registry';

export interface ScimProvisioningPayload {
  organizationId: string;
  action: 'provision' | 'deprovision' | 'sync';
  userId: string;
  email: string;
}

export class ScimProvisioningProcessor extends BaseProcessor<ScimProvisioningPayload> {
  protected readonly queueName = QUEUE_NAMES.SCIM_PROVISIONING;
  protected readonly processorName = 'ScimProvisioningProcessor';

  constructor(logger: Logger, config: ProcessorConfig) {
    super(logger, config);
  }

  protected async process(job: Job<ScimProvisioningPayload>, logger: Logger): Promise<void> {
    const { organizationId, action, userId, email } = job.data;
    logger.info({ organizationId, action, userId, email }, 'Processing asynchronous SCIM 2.0 provisioning task');
  }
}
