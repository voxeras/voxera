import { defaultMetricsRegistry } from './registry';

export const httpActiveRequests = defaultMetricsRegistry.gauge(
  'voxera_http_active_requests',
  'Number of HTTP requests currently in-flight',
  ['service']
);

export const sseActiveConnections = defaultMetricsRegistry.gauge(
  'voxera_sse_active_connections',
  'Number of active Server-Sent Events subscriber connections',
  ['service']
);

export const bullmqQueueJobs = defaultMetricsRegistry.gauge(
  'voxera_bullmq_queue_jobs',
  'Number of jobs in BullMQ queues by state',
  ['queue', 'state']
);

export const circuitBreakerState = defaultMetricsRegistry.gauge(
  'voxera_circuit_breaker_state',
  'Circuit breaker state (0 = Closed, 1 = Half-Open, 2 = Open)',
  ['service']
);

export const systemMemoryBytes = defaultMetricsRegistry.gauge(
  'voxera_system_memory_bytes',
  'Process memory usage in bytes',
  ['type']
);
