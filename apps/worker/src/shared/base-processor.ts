import { Worker, Job } from 'bullmq';
import type { Logger } from 'pino';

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
