import { AsyncLocalStorage } from 'async_hooks';

export interface RequestContext {
  requestId?: string;
  traceId?: string;
  spanId?: string;
  userId?: string;
  organizationId?: string;
  workspaceId?: string;
  jobId?: string;
  queueName?: string;
  service?: string;
}

const asyncLocalStorage = new AsyncLocalStorage<RequestContext>();

/**
 * Runs a function within an asynchronous trace/tenant context.
 */
export function runWithContext<T>(context: RequestContext, fn: () => T): T {
  return asyncLocalStorage.run(context, fn);
}

/**
 * Gets the current active request/trace context.
 */
export function getContext(): RequestContext | undefined {
  return asyncLocalStorage.getStore();
}

/**
 * Merges partial context into the current active context.
 */
export function updateContext(updates: Partial<RequestContext>): void {
  const current = asyncLocalStorage.getStore();
  if (current) {
    Object.assign(current, updates);
  }
}
