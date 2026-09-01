import { defaultMetricsRegistry } from './registry';

export const httpRequestsTotal = defaultMetricsRegistry.counter(
  'voxera_http_requests_total',
  'Total number of HTTP requests received',
  ['method', 'route', 'status']
);

export const mongoOperationsTotal = defaultMetricsRegistry.counter(
  'voxera_mongo_operations_total',
  'Total number of MongoDB operations executed',
  ['operation', 'collection', 'status']
);

export const redisOperationsTotal = defaultMetricsRegistry.counter(
  'voxera_redis_operations_total',
  'Total number of Redis operations executed',
  ['command', 'status']
);

export const bullmqJobsTotal = defaultMetricsRegistry.counter(
  'voxera_bullmq_jobs_total',
  'Total number of BullMQ jobs processed',
  ['queue', 'status']
);

export const publishingAttemptsTotal = defaultMetricsRegistry.counter(
  'voxera_publishing_attempts_total',
  'Total publication dispatch attempts',
  ['provider', 'status']
);

export const socialApiRequestsTotal = defaultMetricsRegistry.counter(
  'voxera_social_api_requests_total',
  'Total requests made to social media provider APIs',
  ['provider', 'action', 'status']
);

export const aiRequestsTotal = defaultMetricsRegistry.counter(
  'voxera_ai_requests_total',
  'Total requests made to AI providers',
  ['provider', 'model', 'feature', 'status']
);

export const aiTokensTotal = defaultMetricsRegistry.counter(
  'voxera_ai_tokens_total',
  'Total AI tokens consumed',
  ['provider', 'model', 'type']
);

export const webhooksTotal = defaultMetricsRegistry.counter(
  'voxera_webhooks_total',
  'Total inbound and outbound webhook events processed',
  ['direction', 'provider', 'status']
);

export const circuitBreakerTripsTotal = defaultMetricsRegistry.counter(
  'voxera_circuit_breaker_trips_total',
  'Total times a circuit breaker has tripped open',
  ['service']
);
