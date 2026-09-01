import { defaultMetricsRegistry } from './registry';

export const httpRequestDurationSeconds = defaultMetricsRegistry.histogram(
  'voxera_http_request_duration_seconds',
  'HTTP request latency in seconds',
  ['method', 'route', 'status'],
  [0.01, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10]
);

export const mongoOperationDurationSeconds = defaultMetricsRegistry.histogram(
  'voxera_mongo_operation_duration_seconds',
  'MongoDB query duration in seconds',
  ['operation', 'collection'],
  [0.001, 0.005, 0.01, 0.05, 0.1, 0.5, 1, 5]
);

export const bullmqJobDurationSeconds = defaultMetricsRegistry.histogram(
  'voxera_bullmq_job_duration_seconds',
  'BullMQ job execution latency in seconds',
  ['queue', 'status'],
  [0.05, 0.1, 0.5, 1, 5, 15, 30, 60, 120]
);

export const socialApiDurationSeconds = defaultMetricsRegistry.histogram(
  'voxera_social_api_duration_seconds',
  'Social media provider API response latency in seconds',
  ['provider', 'action'],
  [0.1, 0.25, 0.5, 1, 2, 5, 10, 30]
);

export const aiRequestDurationSeconds = defaultMetricsRegistry.histogram(
  'voxera_ai_request_duration_seconds',
  'AI provider request response latency in seconds',
  ['provider', 'model', 'feature'],
  [0.2, 0.5, 1, 2, 5, 10, 20, 45]
);
