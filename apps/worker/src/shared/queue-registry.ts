import { Queue } from 'bullmq';
import type { RedisOptions } from 'ioredis';

/** All queue names used in the Voxera platform */
export const QUEUE_NAMES = {
  PUBLISHING: 'publishing',
  SCHEDULING: 'scheduling',
  SCHEDULER: 'scheduler',
  PUBLISH_RETRY: 'publish-retry',
  PUBLISH_RECONCILIATION: 'publish-reconciliation',
  DEAD_LETTER: 'dead-letter',
  SOCIAL_SYNC: 'social-sync',
  ANALYTICS: 'analytics',
  MEDIA: 'media',
  MEDIA_PROCESSING: 'media-processing',
  NOTIFICATIONS: 'notifications',
  AI_PROCESSING: 'ai-processing',
  ACTIVITIES: 'activities',
  CLEANUP: 'cleanup',
  OUTBOX_DISPATCH: 'outbox-dispatch',
  SOCIAL_CREDENTIALS: 'social-credentials',
  SOCIAL_WEBHOOKS: 'social-webhooks',
  CONTENT_VALIDATION: 'content-validation',
  LINK_PREVIEW: 'link-preview',
  APPROVALS: 'approvals',
  AUTOMATIONS: 'automations',
  REPORTS_DELIVERY: 'reports-delivery',
  PRIVACY_EXPORT: 'privacy-export',
  WEBHOOK_DELIVERY: 'webhook-delivery',
  ANALYTICS_AGGREGATOR: 'analytics-aggregator',
  LISTENING_EVALUATOR: 'listening-evaluator',
  // Phase 8 Queues
  AI_GENERATION: 'ai-generation',
  STRIPE_WEBHOOK: 'stripe-webhook',
  SOCIAL_SYNC_METRICS: 'social-sync-metrics',
  SOCIAL_SYNC_AUDIENCE: 'social-sync-audience',
  REALTIME_NOTIFICATION: 'realtime-notification',
  // Phase 10 Enterprise Queues
  SEARCH_INDEXING: 'search-indexing',
  DATA_PLATFORM: 'data-platform',
  GOVERNANCE: 'governance',
  SCIM_PROVISIONING: 'scim-provisioning',
} as const;

export type QueueName = (typeof QUEUE_NAMES)[keyof typeof QUEUE_NAMES];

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
