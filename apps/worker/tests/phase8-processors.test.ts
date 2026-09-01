import pino from 'pino';
import { AiGenerationProcessor } from '../src/processors/ai/ai-generation.processor';
import { ProcessStripeWebhookProcessor } from '../src/processors/billing/process-stripe-webhook.processor';
import { SyncSocialMetricsProcessor } from '../src/processors/social/sync-social-metrics.processor';
import { SyncAudienceInsightsProcessor } from '../src/processors/social/sync-audience-insights.processor';
import { PublishRealtimeNotificationProcessor } from '../src/processors/notifications/publish-realtime-notification.processor';

describe('Phase 8 Worker Processors', () => {
  const logger = pino({ level: 'silent' });
  const config = { redisUrl: 'redis://localhost:6379' };

  it('instantiates AiGenerationProcessor correctly', () => {
    const processor = new AiGenerationProcessor(logger, config);
    expect(processor).toBeDefined();
  });

  it('instantiates ProcessStripeWebhookProcessor correctly', () => {
    const processor = new ProcessStripeWebhookProcessor(logger, config);
    expect(processor).toBeDefined();
  });

  it('instantiates SyncSocialMetricsProcessor correctly', () => {
    const processor = new SyncSocialMetricsProcessor(logger, config);
    expect(processor).toBeDefined();
  });

  it('instantiates SyncAudienceInsightsProcessor correctly', () => {
    const processor = new SyncAudienceInsightsProcessor(logger, config);
    expect(processor).toBeDefined();
  });

  it('instantiates PublishRealtimeNotificationProcessor correctly', () => {
    const processor = new PublishRealtimeNotificationProcessor(logger, config);
    expect(processor).toBeDefined();
  });
});
