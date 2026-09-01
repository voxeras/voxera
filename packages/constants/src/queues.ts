export const QUEUE_NAMES = {
  PUBLISHING: 'publishing',
  SCHEDULER: 'scheduler',
  MEDIA: 'media',
  MEDIA_PROCESSING: 'media-processing',
  NOTIFICATIONS: 'notifications',
  ACTIVITIES: 'activities',
  DEAD_LETTER: 'dead-letter',
  ANALYTICS: 'analytics',
  ANALYTICS_AGGREGATOR: 'analytics-aggregator',
  AUTOMATIONS: 'automations',
  APPROVALS: 'approvals',
  REPORTS_DELIVERY: 'reports-delivery',
  AI_GENERATION: 'ai-generation',
  BILLING_WEBHOOK: 'billing-webhook',
  SOCIAL_SYNC_METRICS: 'social-sync-metrics',
  SOCIAL_SYNC_AUDIENCE: 'social-sync-audience',
  REALTIME_NOTIFICATION: 'realtime-notification',
  WEBHOOK_DELIVERY: 'webhook-delivery',
  CLEANUP: 'cleanup',
  // Phase 10 Enterprise Queues
  SEARCH_INDEXING: 'search-indexing',
  DATA_PLATFORM: 'data-platform',
  GOVERNANCE: 'governance',
  SCIM_PROVISIONING: 'scim-provisioning',
} as const;

export type QueueName = (typeof QUEUE_NAMES)[keyof typeof QUEUE_NAMES];
