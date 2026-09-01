import type { EventConsumer, EventJobPayload } from './types';

export interface ProcessedEventChecker {
  hasProcessed(eventId: string, consumerName: string): Promise<boolean>;
  markProcessed(eventId: string, consumerName: string): Promise<void>;
}

export abstract class IdempotentEventConsumer implements EventConsumer {
  abstract consumerName: string;
  private checker: ProcessedEventChecker;

  constructor(checker: ProcessedEventChecker) {
    this.checker = checker;
  }

  abstract processEvent(data: EventJobPayload): Promise<void>;

  async handle(data: EventJobPayload): Promise<void> {
    const { eventId } = data;
    const isProcessed = await this.checker.hasProcessed(eventId, this.consumerName);

    if (isProcessed) {
      return;
    }

    await this.processEvent(data);
    await this.checker.markProcessed(eventId, this.consumerName);
  }
}
