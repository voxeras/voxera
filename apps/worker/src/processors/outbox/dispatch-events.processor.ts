import { Job } from 'bullmq';
import type { Logger } from 'pino';
import mongoose from 'mongoose';
import { BaseProcessor, type ProcessorConfig } from '../../shared/base-processor';

/**
 * Outbox Dispatcher Processor
 * 
 * Polls the outbox_events collection for pending events and dispatches
 * them to their target BullMQ queues. This is the core of the
 * transactional outbox pattern.
 * 
 * Runs as a repeatable BullMQ job (every 2 seconds by default).
 */
export class DispatchEventsProcessor extends BaseProcessor<Record<string, never>> {
  protected readonly queueName = 'outbox-dispatch';
  protected readonly processorName = 'dispatch-events';

  constructor(logger: Logger, config: ProcessorConfig) {
    super(logger, { ...config, concurrency: 1 });
  }

  protected async process(_job: Job, logger: Logger): Promise<void> {
    // Phase 1 scaffold — full implementation in Phase 2+
    // This will:
    // 1. Query outbox_events where deliveryStatus = 'pending'
    // 2. Claim events by setting status to 'dispatching'
    // 3. Route each event to target queues via EventRouter
    // 4. Mark as 'delivered' on success, 'failed' on error
    
    const db = mongoose.connection;
    if (db.readyState !== 1) {
      logger.warn('Database not connected, skipping outbox dispatch');
      return;
    }

    logger.debug('Outbox dispatch cycle — scaffold (no events to process yet)');
  }
}
