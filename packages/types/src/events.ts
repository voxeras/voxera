// Event system types for the transactional outbox pattern

/** Domain event metadata attached to every outbox event */
export interface EventMetadata {
  eventId: string;
  correlationId: string;
  causationId: string | null;
  source: string;
  organizationId: string;
  workspaceId?: string;
  userId?: string;
  timestamp: Date;
}

/** Input for writing an event to the outbox */
export interface OutboxEventInput {
  eventType: string;
  payload: Record<string, unknown>;
  metadata: EventMetadata;
}

/** Outbox event as stored in MongoDB */
export interface OutboxEvent extends OutboxEventInput {
  _id: string;
  deliveryStatus: OutboxDeliveryStatus;
  dispatchAttempts: number;
  lastDispatchAttemptAt: Date | null;
  lastDispatchError: string | null;
  deliveredAt: Date | null;
  createdAt: Date;
}

export type OutboxDeliveryStatus = 'pending' | 'dispatching' | 'delivered' | 'failed' | 'dead_letter';

/** Processed event record for idempotent consumers */
export interface ProcessedEvent {
  _id: string;
  eventId: string;
  consumerName: string;
  processedAt: Date;
  createdAt: Date;
}

/** Job payload structure for BullMQ event consumer jobs */
export interface EventJobPayload {
  eventId: string;
  eventType: string;
  payload: Record<string, unknown>;
  metadata: EventMetadata;
}

/** Base payload for all background jobs */
export interface BaseJobPayload {
  organizationId: string;
  workspaceId?: string;
  userId?: string;
  idempotencyKey: string;
  correlationId: string;
}
