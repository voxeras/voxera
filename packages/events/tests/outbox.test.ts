import { OutboxWriterImpl } from '../src/outbox';
import { IdempotentEventConsumer, ProcessedEventChecker } from '../src/consumer';
import { getTargetQueues } from '../src/catalog';
import type { OutboxEventInput, EventJobPayload } from '@voxera/types';

describe('OutboxWriterImpl', () => {
  it('should format and create outbox event documents with pending status', async () => {
    const createdDocs: any[] = [];
    const mockModel = {
      create: jest.fn().mockImplementation(async (docs) => {
        createdDocs.push(...docs);
        return docs;
      }),
    };

    const writer = new OutboxWriterImpl(mockModel);
    const eventInput: OutboxEventInput = {
      eventType: 'post.published',
      payload: { postId: 'post-1', socialAccountId: 'sa-1' },
      metadata: {
        eventId: 'evt-123',
        correlationId: 'req-456',
        causationId: null,
        source: 'publishing',
        organizationId: 'org-1',
        workspaceId: 'ws-1',
        timestamp: new Date(),
      },
    };

    await writer.write(eventInput);

    expect(mockModel.create).toHaveBeenCalledTimes(1);
    expect(createdDocs).toHaveLength(1);
    expect(createdDocs[0].eventType).toBe('post.published');
    expect(createdDocs[0].deliveryStatus).toBe('pending');
    expect(createdDocs[0].metadata.eventId).toBe('evt-123');
  });

  it('should support batch writes with session options', async () => {
    const mockModel = {
      create: jest.fn().mockResolvedValue([]),
    };
    const writer = new OutboxWriterImpl(mockModel);
    const mockSession = { id: 'mongo-session-1' };

    const events: OutboxEventInput[] = [
      {
        eventType: 'post.scheduled',
        payload: { postId: 'p1' },
        metadata: {
          eventId: 'e1',
          correlationId: 'c1',
          causationId: null,
          source: 'content',
          organizationId: 'org-1',
          timestamp: new Date(),
        },
      },
      {
        eventType: 'post.scheduled',
        payload: { postId: 'p2' },
        metadata: {
          eventId: 'e2',
          correlationId: 'c1',
          causationId: null,
          source: 'content',
          organizationId: 'org-1',
          timestamp: new Date(),
        },
      },
    ];

    await writer.writeBatch(events, { session: mockSession });

    expect(mockModel.create).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({ deliveryStatus: 'pending' }),
        expect.objectContaining({ deliveryStatus: 'pending' }),
      ]),
      { session: mockSession }
    );
  });
});

describe('IdempotentEventConsumer', () => {
  class InMemoryChecker implements ProcessedEventChecker {
    private processed = new Set<string>();

    async hasProcessed(eventId: string, consumerName: string): Promise<boolean> {
      return this.processed.has(`${eventId}:${consumerName}`);
    }

    async markProcessed(eventId: string, consumerName: string): Promise<void> {
      this.processed.add(`${eventId}:${consumerName}`);
    }
  }

  class TestConsumer extends IdempotentEventConsumer {
    consumerName = 'test-notification-consumer';
    public executionCount = 0;

    async processEvent(_data: EventJobPayload): Promise<void> {
      this.executionCount += 1;
    }
  }

  it('should process an event once and ignore duplicate invocations', async () => {
    const checker = new InMemoryChecker();
    const consumer = new TestConsumer(checker);

    const payload: EventJobPayload = {
      eventId: 'evt-unique-1',
      eventType: 'post.published',
      payload: { postId: '123' },
      metadata: {
        eventId: 'evt-unique-1',
        correlationId: 'corr-1',
        causationId: null,
        source: 'publishing',
        organizationId: 'org-1',
        timestamp: new Date(),
      },
    };

    // First handle
    await consumer.handle(payload);
    expect(consumer.executionCount).toBe(1);

    // Second handle (duplicate)
    await consumer.handle(payload);
    expect(consumer.executionCount).toBe(1); // Still 1, skipped!
  });
});

describe('Event Catalog & Routing', () => {
  it('should route domain events to target BullMQ queues according to catalog', () => {
    expect(getTargetQueues('content_item.created')).toEqual([
      'content-validation',
      'notifications',
      'activities',
    ]);
    expect(getTargetQueues('publication.published')).toEqual(['analytics', 'notifications', 'activities']);
    expect(getTargetQueues('media.uploaded')).toEqual(['activities']);
    expect(getTargetQueues('unknown.event')).toEqual([]);
  });
});
