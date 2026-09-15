import { PublishingProcessor } from '../src/processors/publishing/publishing.processor';
import { SchedulerProcessor } from '../src/processors/scheduler/scheduler.processor';
import { PublishRetryProcessor } from '../src/processors/publishing/publish-retry.processor';
import { PublishReconciliationProcessor } from '../src/processors/publishing/publish-reconciliation.processor';
import { DeadLetterProcessor } from '../src/processors/publishing/dead-letter.processor';

describe('Publishing Worker Processors (Phase 6 Suite)', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ success: true, data: { claimed: 0, results: [] } }),
    }) as any;
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });
  const mockLogger: any = {
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
    debug: jest.fn(),
    child: jest.fn().mockReturnThis(),
  };

  const mockConfig: any = {
    redisUrl: 'redis://localhost:6379',
    concurrency: 5,
  };

  it('should instantiate and process publishing processor job', async () => {
    const processor = new PublishingProcessor(mockLogger, mockConfig);
    const mockJob: any = {
      id: 'job-pub-1',
      data: {
        publicationId: 'pub-123',
        organizationId: 'org-1',
        workspaceId: 'ws-1',
        provider: 'x',
      },
    };

    await (processor as any).process(mockJob, mockLogger);
    expect(mockLogger.info).toHaveBeenCalledWith(
      expect.objectContaining({ publicationId: 'pub-123' }),
      expect.any(String)
    );
  });

  it('should instantiate and process scheduler processor job', async () => {
    const processor = new SchedulerProcessor(mockLogger, mockConfig);
    const mockJob: any = { id: 'sched-1', data: {} };

    await (processor as any).process(mockJob, mockLogger);
    expect(mockLogger.info).toHaveBeenCalled();
  });

  it('should instantiate and process publish retry job', async () => {
    const processor = new PublishRetryProcessor(mockLogger, mockConfig);
    const mockJob: any = {
      id: 'retry-1',
      data: {
        publicationId: 'pub-retry-123',
        attemptNumber: 2,
      },
    };

    await (processor as any).process(mockJob, mockLogger);
    expect(mockLogger.info).toHaveBeenCalledWith(
      expect.objectContaining({ publicationId: 'pub-retry-123' }),
      expect.any(String)
    );
  });

  it('should instantiate and process reconciliation job', async () => {
    const processor = new PublishReconciliationProcessor(mockLogger, mockConfig);
    const mockJob: any = {
      id: 'recon-1',
      data: {
        publicationId: 'pub-recon-123',
        attemptId: 'att-123',
      },
    };

    await (processor as any).process(mockJob, mockLogger);
    expect(mockLogger.info).toHaveBeenCalledWith(
      expect.objectContaining({ publicationId: 'pub-recon-123' }),
      expect.any(String)
    );
  });

  it('should instantiate and process dead letter job', async () => {
    const processor = new DeadLetterProcessor(mockLogger, mockConfig);
    const mockJob: any = {
      id: 'dl-1',
      data: {
        publicationId: 'pub-failed-123',
        attemptId: 'att-fail-1',
      },
    };

    await (processor as any).process(mockJob, mockLogger);
    expect(mockLogger.warn).toHaveBeenCalledWith(
      expect.objectContaining({ publicationId: 'pub-failed-123' }),
      expect.any(String)
    );
  });
});
