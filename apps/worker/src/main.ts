import mongoose from 'mongoose';
import { config, logger } from './config';
import { QueueRegistry, QUEUE_NAMES } from './shared/queue-registry';
import { DispatchEventsProcessor } from './processors/outbox/dispatch-events.processor';
import { PublishingProcessor } from './processors/publishing/publishing.processor';
import { SchedulerProcessor } from './processors/scheduler/scheduler.processor';
import { ProcessWebhookProcessor } from './processors/social/process-webhook.processor';
import { EngagementSyncProcessor } from './processors/social/engagement-sync.processor';
import type { BaseProcessor } from './shared/base-processor';

const processors: BaseProcessor[] = [];
let queueRegistry: QueueRegistry;

async function bootstrap(): Promise<void> {
  logger.info('Starting Voxera Worker...');

  try {
    await mongoose.connect(config.mongodbUri);
    logger.info('Connected to MongoDB');
  } catch (error) {
    logger.fatal({ error }, 'Failed to connect to MongoDB');
    process.exit(1);
  }

  queueRegistry = new QueueRegistry(config.redisUrl);
  const processorConfig = { redisUrl: config.redisUrl };

  const outboxProcessor = new DispatchEventsProcessor(logger, processorConfig);
  const publishingProcessor = new PublishingProcessor(logger, processorConfig);
  const schedulerProcessor = new SchedulerProcessor(logger, processorConfig);
  const webhookProcessor = new ProcessWebhookProcessor(logger, processorConfig);
  const engagementSyncProcessor = new EngagementSyncProcessor(logger, processorConfig);
  processors.push(
    outboxProcessor,
    publishingProcessor,
    schedulerProcessor,
    webhookProcessor,
    engagementSyncProcessor
  );

  const outboxQueue = queueRegistry.getQueue(QUEUE_NAMES.OUTBOX_DISPATCH);
  await outboxQueue.upsertJobScheduler(
    'outbox-dispatch-scheduler',
    { every: config.outboxPollIntervalMs },
    { name: 'dispatch-events' },
  );

  const schedulerQueue = queueRegistry.getQueue(QUEUE_NAMES.SCHEDULER);
  await schedulerQueue.upsertJobScheduler(
    'due-publications-scheduler',
    { every: 30000 },
    { name: 'dispatch-due-publications' },
  );

  const webhookQueue = queueRegistry.getQueue(QUEUE_NAMES.SOCIAL_WEBHOOKS);
  await webhookQueue.upsertJobScheduler(
    'social-webhook-processor',
    { every: 15000 },
    { name: 'process-webhooks' },
  );

  const engagementQueue = queueRegistry.getQueue(QUEUE_NAMES.SOCIAL_SYNC_METRICS);
  await engagementQueue.upsertJobScheduler(
    'inbox-insights-sync',
    { every: 300000 },
    { name: 'sync-inbox-and-insights' },
  );

  for (const processor of processors) {
    processor.start();
  }

  logger.info(
    { processorCount: processors.length },
    'Voxera Worker started successfully',
  );
}

async function shutdown(signal: string): Promise<void> {
  logger.info({ signal }, 'Shutting down worker...');

  for (const processor of processors) {
    await processor.stop();
  }

  if (queueRegistry) {
    await queueRegistry.closeAll();
  }

  await mongoose.disconnect();

  logger.info('Worker shut down gracefully');
  process.exit(0);
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

bootstrap().catch((error) => {
  logger.fatal({ error }, 'Worker bootstrap failed');
  process.exit(1);
});
