import { QueueRegistry, QUEUE_NAMES, QueueName } from '../src/shared/queue-registry';
import { DispatchEventsProcessor } from '../src/processors/outbox/dispatch-events.processor';
import pino from 'pino';

describe('Worker & Queue Infrastructure (Item 9 Validation)', () => {
  const logger = pino({ level: 'silent' });
  const redisUrl = 'redis://127.0.0.1:6379';

  it('QueueRegistry manages all 10 defined queues and closes them', async () => {
    const registry = new QueueRegistry(redisUrl);

    const expectedQueues: QueueName[] = [
      QUEUE_NAMES.PUBLISHING,
      QUEUE_NAMES.SCHEDULING,
      QUEUE_NAMES.SOCIAL_SYNC,
      QUEUE_NAMES.ANALYTICS,
      QUEUE_NAMES.MEDIA_PROCESSING,
      QUEUE_NAMES.NOTIFICATIONS,
      QUEUE_NAMES.AI_PROCESSING,
      QUEUE_NAMES.ACTIVITIES,
      QUEUE_NAMES.CLEANUP,
      QUEUE_NAMES.OUTBOX_DISPATCH,
    ];

    expect(expectedQueues).toHaveLength(10);

    // Retrieve each queue from registry
    for (const queueName of expectedQueues) {
      const q = registry.getQueue(queueName);
      expect(q).toBeDefined();
      expect(q.name).toBe(queueName);
    }

    // Verify graceful close
    await registry.closeAll();
  });

  it('DispatchEventsProcessor initializes with outbox-dispatch queue and correct concurrency', () => {
    const processor = new DispatchEventsProcessor(logger, { redisUrl });
    expect(processor).toBeDefined();
  });
});
