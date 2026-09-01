import type { OutboxWriter, OutboxEventInput, OutboxWriterOptions } from './types';

// Generic model interface to avoid direct mongoose dependency in shared package
export interface MongooseModelLike {
  create(docs: unknown[], options?: { session?: unknown }): Promise<unknown[]>;
}

export class OutboxWriterImpl implements OutboxWriter {
  private model: MongooseModelLike;

  constructor(model: MongooseModelLike) {
    this.model = model;
  }

  async write(event: OutboxEventInput, options?: OutboxWriterOptions): Promise<void> {
    await this.model.create([{ ...event, deliveryStatus: 'pending' }], { session: options?.session });
  }

  async writeBatch(events: OutboxEventInput[], options?: OutboxWriterOptions): Promise<void> {
    const docs = events.map((event) => ({ ...event, deliveryStatus: 'pending' }));
    await this.model.create(docs, { session: options?.session });
  }
}
