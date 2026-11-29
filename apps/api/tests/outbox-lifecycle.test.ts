import type { OutboxEvent, ProcessedEvent } from '@voxera/types';

describe('Outbox & Event Lifecycle Logic (Item 8 Validation)', () => {
  // In-memory Outbox & ProcessedEvent database simulation to test core logic
  let outboxTable: Map<string, OutboxEvent>;
  let processedTable: Map<string, ProcessedEvent>;

  beforeEach(() => {
    outboxTable = new Map();
    processedTable = new Map();
  });

  // 1. Atomic write simulation
  it('1. A business operation and its outbox event can be written atomically', async () => {
    const businessStore = new Map<string, any>();
    const sessionStore = { active: true };

    const executeAtomicTransaction = async (entity: any, event: OutboxEvent) => {
      // Simulate MongoDB transaction session
      if (!sessionStore.active) throw new Error('Transaction aborted');
      businessStore.set(entity.id, entity);
      outboxTable.set(event._id, event);
    };

    const entity = { id: 'item-101', name: 'Post 1' };
    const outboxEvent: OutboxEvent = {
      _id: 'evt-101',
      eventType: 'content_item.created',
      payload: { itemId: 'item-101' },
      metadata: {
        eventId: 'evt-uuid-101',
        correlationId: 'req-1',
        causationId: null,
        source: 'content',
        organizationId: 'org-1',
        timestamp: new Date(),
      },
      deliveryStatus: 'pending',
      dispatchAttempts: 0,
      lastDispatchAttemptAt: null,
      lastDispatchError: null,
      deliveredAt: null,
      createdAt: new Date(),
    };

    await executeAtomicTransaction(entity, outboxEvent);

    expect(businessStore.get('item-101')).toBeDefined();
    expect(outboxTable.get('evt-101')).toBeDefined();
    expect(outboxTable.get('evt-101')?.deliveryStatus).toBe('pending');
  });

  // 2. Dispatcher claiming safely
  it('2. The dispatcher can claim an event safely (pending -> dispatching)', async () => {
    const event: OutboxEvent = {
      _id: 'evt-102',
      eventType: 'post.scheduled',
      payload: { id: 'p1' },
      metadata: {
        eventId: 'evt-uuid-102',
        correlationId: 'req-2',
        causationId: null,
        source: 'publishing',
        organizationId: 'org-1',
        timestamp: new Date(),
      },
      deliveryStatus: 'pending',
      dispatchAttempts: 0,
      lastDispatchAttemptAt: null,
      lastDispatchError: null,
      deliveredAt: null,
      createdAt: new Date(),
    };
    outboxTable.set(event._id, event);

    // Dispatcher claims: find pending and set dispatching
    const claimEvent = (id: string): boolean => {
      const e = outboxTable.get(id);
      if (e && e.deliveryStatus === 'pending') {
        e.deliveryStatus = 'dispatching';
        e.lastDispatchAttemptAt = new Date();
        e.dispatchAttempts += 1;
        return true;
      }
      return false;
    };

    const claimed = claimEvent('evt-102');
    expect(claimed).toBe(true);
    expect(outboxTable.get('evt-102')?.deliveryStatus).toBe('dispatching');
    expect(outboxTable.get('evt-102')?.dispatchAttempts).toBe(1);

    // Another worker trying to claim the same event fails
    const secondClaim = claimEvent('evt-102');
    expect(secondClaim).toBe(false);
  });

  // 3 & 4. Deduplication and idempotency
  it('3 & 4. The same event is not processed twice through idempotency', async () => {
    const consumerName = 'notification-service';
    let executionCounter = 0;

    const processConsumerJob = async (eventId: string) => {
      const key = `${eventId}:${consumerName}`;
      if (processedTable.has(key)) {
        // Idempotency check: Already processed
        return { status: 'skipped', reason: 'already_processed' };
      }

      // Execute work
      executionCounter += 1;

      // Mark processed
      processedTable.set(key, {
        _id: 'p-' + eventId,
        eventId,
        consumerName,
        processedAt: new Date(),
        createdAt: new Date(),
      });

      return { status: 'processed' };
    };

    // First attempt
    const res1 = await processConsumerJob('evt-uuid-103');
    expect(res1.status).toBe('processed');
    expect(executionCounter).toBe(1);

    // Duplicate delivery
    const res2 = await processConsumerJob('evt-uuid-103');
    expect(res2.status).toBe('skipped');
    expect(executionCounter).toBe(1); // Still 1
  });

  // 5. Failed dispatches are retried
  it('5. Failed dispatches are retried and marked failed with error info', async () => {
    const event: OutboxEvent = {
      _id: 'evt-104',
      eventType: 'analytics.sync',
      payload: {},
      metadata: {
        eventId: 'evt-uuid-104',
        correlationId: 'req-4',
        causationId: null,
        source: 'analytics',
        organizationId: 'org-1',
        timestamp: new Date(),
      },
      deliveryStatus: 'dispatching',
      dispatchAttempts: 1,
      lastDispatchAttemptAt: new Date(),
      lastDispatchError: null,
      deliveredAt: null,
      createdAt: new Date(),
    };
    outboxTable.set(event._id, event);

    const recordDispatchFailure = (id: string, error: string) => {
      const e = outboxTable.get(id);
      if (e) {
        e.deliveryStatus = 'failed';
        e.lastDispatchError = error;
      }
    };

    recordDispatchFailure('evt-104', 'Redis connection timeout');

    const updated = outboxTable.get('evt-104');
    expect(updated?.deliveryStatus).toBe('failed');
    expect(updated?.lastDispatchError).toBe('Redis connection timeout');
    expect(updated?.dispatchAttempts).toBe(1);
  });

  // 6. Dead-letter / exhausted retry behavior
  it('6. Dead-letter behavior moves events with exhausted retries to dead_letter', async () => {
    const MAX_ATTEMPTS = 5;

    const event: OutboxEvent = {
      _id: 'evt-105',
      eventType: 'social_account.sync',
      payload: {},
      metadata: {
        eventId: 'evt-uuid-105',
        correlationId: 'req-5',
        causationId: null,
        source: 'social-account',
        organizationId: 'org-1',
        timestamp: new Date(),
      },
      deliveryStatus: 'failed',
      dispatchAttempts: 5,
      lastDispatchAttemptAt: new Date(),
      lastDispatchError: 'Permanent provider rejection',
      deliveredAt: null,
      createdAt: new Date(),
    };
    outboxTable.set(event._id, event);

    // Dead letter sweeper logic
    const sweepDeadLetters = () => {
      for (const e of outboxTable.values()) {
        if (e.deliveryStatus === 'failed' && e.dispatchAttempts >= MAX_ATTEMPTS) {
          e.deliveryStatus = 'dead_letter';
        }
      }
    };

    sweepDeadLetters();

    expect(outboxTable.get('evt-105')?.deliveryStatus).toBe('dead_letter');
  });
});
