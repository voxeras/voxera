import { ProcessWebhookProcessor } from '../src/processors/social/process-webhook.processor';
import { EngagementSyncProcessor } from '../src/processors/social/engagement-sync.processor';

describe('Worker product cases: inbox webhooks and insights sync', () => {
  const originalFetch = global.fetch;
  const logger: any = {
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
    debug: jest.fn(),
    child: jest.fn().mockReturnThis(),
  };
  const config = { redisUrl: 'redis://localhost:6379' };

  beforeEach(() => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ success: true, data: { processed: 2, ingested: 1 } }),
    }) as any;
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('TC-WORKER-01 process-webhook calls internal inbox ingest', async () => {
    const processor = new ProcessWebhookProcessor(logger, config);
    await (processor as any).process({ id: 'job-1', data: {} }, logger);

    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining('/api/v1/internal/engagement/process-webhooks'),
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({
          'x-internal-worker-secret': expect.any(String),
        }),
      })
    );
  });

  it('TC-WORKER-02 engagement sync polls YouTube comments and last-post insights', async () => {
    const processor = new EngagementSyncProcessor(logger, config);
    await (processor as any).process({ id: 'job-2', data: {} }, logger);

    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining('/api/v1/internal/engagement/sync-inbox-and-insights'),
      expect.objectContaining({ method: 'POST' })
    );
  });
});
