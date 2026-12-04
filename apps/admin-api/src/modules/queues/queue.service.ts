import { Queue } from 'bullmq';
import { QUEUE_NAMES } from '@voxera/constants';
import { redactSensitiveData } from '@voxera/observability';
import { badRequest, notFound } from '@voxera/staff-auth';
import { sumMetricsInRange } from '../slo/compute';

export const KNOWN_QUEUES: string[] = Object.values(QUEUE_NAMES);

export interface QueueStats {
  name: string;
  waiting: number;
  active: number;
  completed: number;
  failed: number;
  delayed: number;
  isPaused: boolean;
}

export interface FailedJob {
  id: string;
  queue: string;
  name: string;
  failedReason?: string;
  stackTrace: string[];
  attemptsMade: number;
  data: Record<string, unknown>;
  timestamp: number;
  failedAt?: number;
}

export interface StuckJob {
  jobId: string;
  queue: string;
  name: string;
  durationSeconds: number;
  data: Record<string, unknown>;
}

type QueueFactory = (name: string) => Pick<Queue, 'getJobCounts' | 'getMetrics' | 'isPaused' | 'getFailed' | 'getActive' | 'getJob' | 'pause' | 'resume' | 'close'>;

/** Strip machine-specific paths from stack traces before they reach the browser. */
function sanitizeStack(stack?: string[] | null): string[] {
  if (!Array.isArray(stack)) return [];
  return stack.map((line) => line.replace(/\/(Users|home)\/[A-Za-z0-9_.-]+\//g, '/app/'));
}

/**
 * Reads and repairs BullMQ queues in the shared Redis. Only queue names Voxera
 * defines are accepted, so a crafted URL can't create or touch arbitrary keys.
 */
export class QueueService {
  private queues = new Map<string, ReturnType<QueueFactory>>();

  constructor(private readonly factory: QueueFactory) {}

  static forRedis(redisUrl: string): QueueService {
    const url = new URL(redisUrl);
    const connection = {
      host: url.hostname,
      port: Number(url.port) || 6379,
      username: url.username || undefined,
      password: url.password ? decodeURIComponent(url.password) : undefined,
      tls: url.protocol === 'rediss:' ? {} : undefined,
    };
    return new QueueService((name) => new Queue(name, { connection }));
  }

  private queue(name: string) {
    if (!KNOWN_QUEUES.includes(name)) throw badRequest(`Unknown queue '${name}'`);
    let q = this.queues.get(name);
    if (!q) {
      q = this.factory(name);
      this.queues.set(name, q);
    }
    return q;
  }

  async stats(): Promise<QueueStats[]> {
    return Promise.all(
      KNOWN_QUEUES.map(async (name) => {
        const q = this.queue(name);
        const [counts, isPaused] = await Promise.all([
          q.getJobCounts('waiting', 'active', 'completed', 'failed', 'delayed'),
          q.isPaused(),
        ]);
        return {
          name,
          waiting: counts.waiting || 0,
          active: counts.active || 0,
          completed: counts.completed || 0,
          failed: counts.failed || 0,
          delayed: counts.delayed || 0,
          isPaused,
        };
      })
    );
  }

  /**
   * Completed and failed job runs across all queues in a time range, from BullMQ's
   * per-minute metrics (the worker records them). `covered` is false when the metrics
   * don't reach back to the start of the range.
   */
  async jobMetrics(range: { from: Date; to: Date }): Promise<{ completed: number; failed: number; covered: boolean }> {
    let completed = 0;
    let failed = 0;
    let covered = true;
    for (const name of KNOWN_QUEUES) {
      const q = this.queue(name);
      const [done, bad] = await Promise.all([q.getMetrics('completed', 0, -1), q.getMetrics('failed', 0, -1)]);
      const c = sumMetricsInRange(done, range);
      const f = sumMetricsInRange(bad, range);
      completed += c.total;
      failed += f.total;
      if (!c.covered || !f.covered) covered = false;
    }
    return { completed, failed, covered };
  }

  async stuck(maxRunMs = 5 * 60_000): Promise<StuckJob[]> {
    const now = Date.now();
    const perQueue = await Promise.all(
      KNOWN_QUEUES.map(async (name) => {
        const active = await this.queue(name).getActive();
        return active
          .filter((job) => job.processedOn && now - job.processedOn > maxRunMs)
          .map((job) => ({
            jobId: job.id || 'unknown',
            queue: name,
            name: job.name,
            durationSeconds: Math.floor((now - (job.processedOn || now)) / 1000),
            data: redactSensitiveData(job.data || {}),
          }));
      })
    );
    return perQueue.flat();
  }

  async failed(queueName?: string, start = 0, limit = 50): Promise<FailedJob[]> {
    const names = queueName ? [queueName] : KNOWN_QUEUES;
    const safeLimit = Math.min(Math.max(limit, 1), 200);
    const perQueue = await Promise.all(
      names.map(async (name) => {
        const jobs = await this.queue(name).getFailed(start, start + safeLimit - 1);
        return jobs.map((job) => this.toFailedJob(name, job));
      })
    );
    return perQueue
      .flat()
      .sort((a, b) => (b.failedAt || b.timestamp) - (a.failedAt || a.timestamp))
      .slice(0, safeLimit);
  }

  async job(queueName: string, jobId: string): Promise<FailedJob> {
    const job = await this.queue(queueName).getJob(jobId);
    if (!job) throw notFound(`Job '${jobId}' was not found in '${queueName}'`);
    return this.toFailedJob(queueName, job);
  }

  async retry(queueName: string, jobId: string): Promise<void> {
    const job = await this.queue(queueName).getJob(jobId);
    if (!job) throw notFound(`Job '${jobId}' was not found in '${queueName}'`);
    await job.retry();
  }

  async discard(queueName: string, jobId: string): Promise<void> {
    const job = await this.queue(queueName).getJob(jobId);
    if (!job) throw notFound(`Job '${jobId}' was not found in '${queueName}'`);
    await job.remove();
  }

  async retryAll(queueName: string, max = 100): Promise<number> {
    const jobs = await this.queue(queueName).getFailed(0, Math.min(max, 1000) - 1);
    let retried = 0;
    for (const job of jobs) {
      try {
        await job.retry();
        retried++;
      } catch {
        /* job moved on since we listed it */
      }
    }
    return retried;
  }

  async setPaused(queueName: string, paused: boolean): Promise<void> {
    const q = this.queue(queueName);
    if (paused) await q.pause();
    else await q.resume();
  }

  async close(): Promise<void> {
    await Promise.all([...this.queues.values()].map((q) => q.close().catch(() => undefined)));
    this.queues.clear();
  }

  private toFailedJob(queue: string, job: { id?: string; name: string; failedReason?: string; stacktrace?: string[] | null; attemptsMade: number; data?: unknown; timestamp: number; finishedOn?: number }): FailedJob {
    return {
      id: job.id || 'unknown',
      queue,
      name: job.name,
      failedReason: job.failedReason,
      stackTrace: sanitizeStack(job.stacktrace),
      attemptsMade: job.attemptsMade,
      data: redactSensitiveData((job.data as Record<string, unknown>) || {}),
      timestamp: job.timestamp,
      failedAt: job.finishedOn,
    };
  }
}
