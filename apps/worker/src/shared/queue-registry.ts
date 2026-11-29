import { Queue } from 'bullmq';
import type { RedisOptions } from 'ioredis';
// All queue names used in the Voxera platform. Defined once in @voxera/constants.
import { QUEUE_NAMES, type QueueName } from '@voxera/constants';

export { QUEUE_NAMES };
export type { QueueName };

/**
 * Registry that manages all BullMQ queues.
 * Centralizes queue creation and configuration.
 */
export class QueueRegistry {
  private queues = new Map<string, Queue>();
  private readonly redisConnection: RedisOptions;

  constructor(redisUrl: string) {
    const url = new URL(redisUrl);
    this.redisConnection = {
      host: url.hostname,
      port: Number(url.port) || 6379,
      password: url.password || undefined,
    };
  }

  /** Get or create a queue by name */
  getQueue(name: QueueName): Queue {
    if (!this.queues.has(name)) {
      const queue = new Queue(name, {
        connection: this.redisConnection,
        defaultJobOptions: {
          removeOnComplete: { count: 1000 },
          removeOnFail: { count: 5000 },
        },
      });
      this.queues.set(name, queue);
    }
    return this.queues.get(name)!;
  }

  /** Close all queues gracefully */
  async closeAll(): Promise<void> {
    const closePromises = Array.from(this.queues.values()).map((q) => q.close());
    await Promise.all(closePromises);
    this.queues.clear();
  }
}
