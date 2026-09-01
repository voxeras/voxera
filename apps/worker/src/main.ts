import mongoose from 'mongoose';
import { config, logger } from './config';
import { QueueRegistry, QUEUE_NAMES } from './shared/queue-registry';
import { DispatchEventsProcessor } from './processors/outbox/dispatch-events.processor';
import type { BaseProcessor } from './shared/base-processor';

const processors: BaseProcessor[] = [];
let queueRegistry: QueueRegistry;

async function bootstrap(): Promise<void> {
  logger.info('Starting Voxera Worker...');

  // Connect to MongoDB
  try {
    await mongoose.connect(config.mongodbUri);
    logger.info('Connected to MongoDB');
  } catch (error) {
    logger.fatal({ error }, 'Failed to connect to MongoDB');
    process.exit(1);
  }

  // Initialize queue registry
  queueRegistry = new QueueRegistry(config.redisUrl);

  // Register processors
  const processorConfig = { redisUrl: config.redisUrl };

  const outboxProcessor = new DispatchEventsProcessor(logger, processorConfig);
  processors.push(outboxProcessor);

  // Register repeatable job for outbox dispatching
  const outboxQueue = queueRegistry.getQueue(QUEUE_NAMES.OUTBOX_DISPATCH);
  await outboxQueue.upsertJobScheduler(
    'outbox-dispatch-scheduler',
    { every: config.outboxPollIntervalMs },
    { name: 'dispatch-events' },
  );

  // Start all processors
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

  // Stop all processors
  for (const processor of processors) {
    await processor.stop();
  }

  // Close queue registry
  if (queueRegistry) {
    await queueRegistry.closeAll();
  }

  // Close MongoDB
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
