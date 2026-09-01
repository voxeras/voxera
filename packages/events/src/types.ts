import type { OutboxEventInput, OutboxEvent, EventMetadata, EventJobPayload, ProcessedEvent } from '@voxera/types';

export type { OutboxEventInput, OutboxEvent, EventMetadata, EventJobPayload, ProcessedEvent };

export interface EventHandler<T = unknown> {
  (payload: T): Promise<void> | void;
}

export interface OutboxWriterOptions {
  session?: unknown; // Mongoose ClientSession
}

export interface OutboxWriter {
  write(event: OutboxEventInput, options?: OutboxWriterOptions): Promise<void>;
  writeBatch(events: OutboxEventInput[], options?: OutboxWriterOptions): Promise<void>;
}

export interface EventConsumer {
  consumerName: string;
  handle(payload: EventJobPayload): Promise<void>;
}
