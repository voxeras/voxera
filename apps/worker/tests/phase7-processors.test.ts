import pino from 'pino';
import { AggregateAnalyticsProcessor } from '../src/processors/analytics/aggregate-analytics.processor';
import { EvaluateListeningAlertsProcessor } from '../src/processors/listening/evaluate-listening-alerts.processor';
import { GenerateReportProcessor } from '../src/processors/reports/generate-report.processor';
import { ExecuteAutomationProcessor } from '../src/processors/automations/execute-automation.processor';
import { DeliverWebhookProcessor } from '../src/processors/developer/deliver-webhook.processor';

describe('Phase 7 Worker Processors Suite', () => {
  const logger = pino({ level: 'silent' });
  const config = { redisUrl: 'redis://localhost:6379' };

  it('should instantiate and configure all Phase 7 background processors', () => {
    const analytics = new AggregateAnalyticsProcessor(logger, config);
    const listening = new EvaluateListeningAlertsProcessor(logger, config);
    const reports = new GenerateReportProcessor(logger, config);
    const automations = new ExecuteAutomationProcessor(logger, config);
    const webhooks = new DeliverWebhookProcessor(logger, config);

    expect(analytics).toBeDefined();
    expect(listening).toBeDefined();
    expect(reports).toBeDefined();
    expect(automations).toBeDefined();
    expect(webhooks).toBeDefined();
  });
});
