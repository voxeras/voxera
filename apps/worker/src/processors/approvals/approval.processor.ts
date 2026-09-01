import { Job } from 'bullmq';
import type { Logger } from 'pino';
import { BaseProcessor, ProcessorConfig } from '../../shared/base-processor';
import { QUEUE_NAMES } from '../../shared/queue-registry';

export interface ApprovalJobData {
  approvalRequestId: string;
  stepId?: string;
  action?: string;
}

export class ApprovalWorkflowProcessor extends BaseProcessor<ApprovalJobData> {
  protected readonly queueName = QUEUE_NAMES.APPROVALS;
  protected readonly processorName = 'ApprovalWorkflowProcessor';

  constructor(logger: Logger, config: ProcessorConfig) {
    super(logger, config);
  }

  protected async process(job: Job<ApprovalJobData>, logger: Logger): Promise<void> {
    const { approvalRequestId, stepId, action } = job.data;
    logger.info(
      { approvalRequestId, stepId, action },
      'Processing approval notification / state transition job'
    );
    // Background worker logs and dispatches external notifications / webhooks if needed
  }
}
