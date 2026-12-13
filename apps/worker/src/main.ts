import mongoose from 'mongoose';
import { config, logger } from './config';
import { QueueRegistry, QUEUE_NAMES } from './shared/queue-registry';
import { DispatchEventsProcessor } from './processors/outbox/dispatch-events.processor';
import { PublishingProcessor } from './processors/publishing/publishing.processor';
import { SchedulerProcessor } from './processors/scheduler/scheduler.processor';
import { ProcessWebhookProcessor } from './processors/social/process-webhook.processor';
import { EngagementSyncProcessor } from './processors/social/engagement-sync.processor';
import { GenerateReportProcessor } from './processors/reports/generate-report.processor';
import { ExecuteAutomationProcessor } from './processors/automations/execute-automation.processor';
import { PrivacyExportProcessor } from './processors/privacy/privacy-export.processor';
import { EvaluateListeningAlertsProcessor } from './processors/listening/evaluate-listening-alerts.processor';
import { MediaProcessingProcessor } from './processors/media/media-processing.processor';
import { errorReporter, type BaseProcessor } from './shared/base-processor';
import { reportProcessErrors } from '@voxera/utils';

reportProcessErrors(errorReporter, process, (err) => logger.fatal({ err }, 'Uncaught error'));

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
  const reportProcessor = new GenerateReportProcessor(logger, processorConfig);
  const automationProcessor = new ExecuteAutomationProcessor(logger, processorConfig);
  const privacyExportProcessor = new PrivacyExportProcessor(logger, processorConfig);
  const listeningProcessor = new EvaluateListeningAlertsProcessor(logger, processorConfig);
  // Video trims (ffmpeg). Kept on its own queue so heavy jobs don't hold up publishing.
  const mediaProcessor = new MediaProcessingProcessor(logger, processorConfig);
  processors.push(
    mediaProcessor,
    outboxProcessor,
    publishingProcessor,
    schedulerProcessor,
    webhookProcessor,
    engagementSyncProcessor,
    reportProcessor,
    automationProcessor,
    privacyExportProcessor,
    listeningProcessor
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
  // Daily: weekly listening digests (each stream gets one a week).
  await schedulerQueue.upsertJobScheduler(
    'listening-digest-scheduler',
    { every: 24 * 60 * 60 * 1000 },
    { name: 'listening-weekly-digests' },
  );
  // Every 2 minutes: alert on conversations past their reply-time target.
  await schedulerQueue.upsertJobScheduler(
    'inbox-sla-scheduler',
    { every: 2 * 60 * 1000 },
    { name: 'inbox-sla-check' },
  );
  // Every 30 minutes: pull new reviews and alert on low ratings.
  await schedulerQueue.upsertJobScheduler(
    'reviews-sync-scheduler',
    { every: 30 * 60 * 1000 },
    { name: 'sync-reviews' },
  );
  // Every minute: vendor schedules (switch on/off at a set time), budget alerts and scores.
  await schedulerQueue.upsertJobScheduler(
    'vendor-tick-scheduler',
    { every: 60 * 1000 },
    { name: 'vendor-tick' },
  );
  // Every 6 hours: refresh ad spend and results.
  await schedulerQueue.upsertJobScheduler(
    'ads-insights-scheduler',
    { every: 6 * 60 * 60 * 1000 },
    { name: 'sync-ad-insights' },
  );
  // Hourly: carry out account deletions after their grace period and purge old deleted organizations.
  await schedulerQueue.upsertJobScheduler(
    'privacy-deletions-scheduler',
    { every: 60 * 60 * 1000 },
    { name: 'run-privacy-deletions' },
  );

  const mediaQueue = queueRegistry.getQueue(QUEUE_NAMES.MEDIA_PROCESSING);
  await mediaQueue.upsertJobScheduler(
    'video-edits-poller',
    { every: 20000 },
    { name: 'process-video-edits' },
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
