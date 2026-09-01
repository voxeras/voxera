import Redis from 'ioredis';
import { config } from '../../config/index';
import { sseService } from './sse.service';

export interface NotificationPubSubMessage {
  type: 'user' | 'org';
  targetId: string; // userId or organizationId
  event: string;
  payload: Record<string, unknown>;
  timestamp: string;
}

export class RedisPubSubService {
  private publisher: Redis | null = null;
  private subscriber: Redis | null = null;
  private isConnected = false;
  private readonly CHANNEL = 'voxera:notifications';

  constructor() {
    this.init();
  }

  private init() {
    if (process.env.NODE_ENV === 'test' && !process.env.REDIS_URL_TEST) {
      // In tests, skip connecting real Redis Pub/Sub unless explicitly configured
      return;
    }

    try {
      this.publisher = new Redis(config.redisUrl, {
        lazyConnect: true,
        maxRetriesPerRequest: 1,
        enableOfflineQueue: false,
      });

      this.subscriber = new Redis(config.redisUrl, {
        lazyConnect: true,
        maxRetriesPerRequest: 1,
        enableOfflineQueue: false,
      });

      this.subscriber.on('message', (_channel, message) => {
        try {
          const parsed: NotificationPubSubMessage = JSON.parse(message);
          if (parsed.type === 'user') {
            sseService.sendToUser(parsed.targetId, parsed.event, parsed.payload);
          } else if (parsed.type === 'org') {
            sseService.broadcastToOrg(parsed.targetId, parsed.event, parsed.payload);
          }
        } catch {
          // Ignore malformed payloads
        }
      });

      Promise.all([this.publisher.connect(), this.subscriber.connect()])
        .then(() => {
          this.isConnected = true;
          return this.subscriber?.subscribe(this.CHANNEL);
        })
        .catch(() => {
          // Redis offline: fall back to in-memory only without throwing
          this.isConnected = false;
        });
    } catch {
      this.isConnected = false;
    }
  }

  /**
   * Publish a real-time notification event.
   * If Redis is available, broadcasts across all API replicas.
   * Also delivers directly to local SSE clients on this process instance.
   */
  public async publishToUser(
    userId: string,
    event: string,
    payload: Record<string, unknown>,
    organizationId?: string
  ): Promise<void> {
    // 1. Direct delivery to clients connected to this instance
    sseService.sendToUser(userId, event, payload, organizationId);

    // 2. Broadcast to other cluster nodes via Redis
    if (this.isConnected && this.publisher) {
      try {
        const msg: NotificationPubSubMessage = {
          type: 'user',
          targetId: userId,
          event,
          payload,
          timestamp: new Date().toISOString(),
        };
        await this.publisher.publish(this.CHANNEL, JSON.stringify(msg));
      } catch {
        // Fallback: local delivery already happened
      }
    }
  }

  public async publishToOrg(
    organizationId: string,
    event: string,
    payload: Record<string, unknown>
  ): Promise<void> {
    // 1. Direct delivery
    sseService.broadcastToOrg(organizationId, event, payload);

    // 2. Cluster broadcast
    if (this.isConnected && this.publisher) {
      try {
        const msg: NotificationPubSubMessage = {
          type: 'org',
          targetId: organizationId,
          event,
          payload,
          timestamp: new Date().toISOString(),
        };
        await this.publisher.publish(this.CHANNEL, JSON.stringify(msg));
      } catch {
        // Fallback
      }
    }
  }

  public async close(): Promise<void> {
    try {
      if (this.subscriber) await this.subscriber.quit();
      if (this.publisher) await this.publisher.quit();
    } catch {
      // Ignore
    }
  }
}

export const redisPubSubService = new RedisPubSubService();
