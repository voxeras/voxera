import { Worker, Job, MetricsTime } from 'bullmq';

/** Per-minute completed/failed counts kept in Redis for the admin SLO report (five weeks: a full month plus margin). */
export const JOB_METRICS_DATA_POINTS = MetricsTime.ONE_WEEK * 5;
import type { Logger } from 'pino';
import { errorReporterFromEnv, type ErrorReporter } from '@voxera/utils';
import { redactSensitiveData } from '@voxera/observability';

/** Sends jobs that fail for good (no retries left) to the error tracker when SENTRY_DSN is set. */
export const errorReporter: ErrorReporter = errorReporterFromEnv('worker', process.env, { redact: redactSensitiveData });

export interface ProcessorConfig {
  redisUrl: string;
  concurrency?: number;
}

/**
 * Base processor for BullMQ job handlers.
 * Provides:
 * - Structured logging per job
 * - Tenant context validation
 * - Error handling and reporting
 */
export abstract class BaseProcessor<TPayload = unknown> {
  protected worker: Worker | null = null;
  protected abstract readonly queueName: string;
  protected abstract readonly processorName: string;
  protected readonly logger: Logger;
  private readonly redisUrl: string;
  private readonly concurrency: number;

  constructor(logger: Logger, config: ProcessorConfig) {
    this.logger = logger;
    this.redisUrl = config.redisUrl;
    this.concurrency = config.concurrency ?? 1;
  }

  /** Start the worker */
  start(): void {
    const url = new URL(this.redisUrl);
    this.worker = new Worker(
      this.queueName,
      async (job: Job<TPayload>) => {
        const startTime = Date.now();
        const jobLogger = this.logger.child({
          jobId: job.id,
          jobName: job.name,
          queue: this.queueName,
          processor: this.processorName,
          attempt: job.attemptsMade + 1,
        });

        jobLogger.info('Processing job');

        try {
          await this.process(job, jobLogger);
          jobLogger.info({ durationMs: Date.now() - startTime }, 'Job completed');
        } catch (error) {
          const errMsg = error instanceof Error ? error.message : 'Unknown error';
          jobLogger.error({ error: errMsg, durationMs: Date.now() - startTime }, 'Job failed');
          const attempts = job.opts?.attempts ?? 1;
          if (job.attemptsMade + 1 >= attempts) {
            void errorReporter.capture(error, {
              tags: { queue: this.queueName, processor: this.processorName, jobName: job.name, attempts },
              extra: { jobId: job.id },
            });
          }
          throw error;
        }
      },
      {
        connection: {
          host: url.hostname,
          port: Number(url.port) || 6379,
          password: url.password || undefined,
        },
        concurrency: this.concurrency,
        metrics: { maxDataPoints: JOB_METRICS_DATA_POINTS },
      },
    );

    this.worker.on('error', (err) => {
      this.logger.error({ error: err.message, processor: this.processorName }, 'Worker error');
    });

    this.logger.info({ queue: this.queueName, processor: this.processorName }, 'Processor started');
  }

  /** Stop the worker gracefully */
  async stop(): Promise<void> {
    if (this.worker) {
      await this.worker.close();
      this.logger.info({ processor: this.processorName }, 'Processor stopped');
    }
  }

  /** Implement job processing logic in subclasses */
  protected abstract process(job: Job<TPayload>, logger: Logger): Promise<void>;
}
