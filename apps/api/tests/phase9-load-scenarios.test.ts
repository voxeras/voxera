import { hashToBucket } from '../src/modules/feature-flags/feature-flag.service';
import { calculateBackoff, withRetry } from '@voxera/utils';
import { runWithContext, getContext } from '@voxera/observability';

describe('Phase 9: High-Throughput Load & Concurrency Scenarios', () => {
  it('should execute 1,000 deterministic feature flag evaluations within 500ms', () => {
    const start = Date.now();
    for (let i = 0; i < 1000; i++) {
      const bucket = hashToBucket('perf-flag', `user-load-${i}`);
      expect(bucket).toBeGreaterThanOrEqual(0);
      expect(bucket).toBeLessThan(100);
    }
    const elapsed = Date.now() - start;
    expect(elapsed).toBeLessThan(500);
  });

  it('should calculate jittered backoffs with correct exponential bounds', () => {
    for (let attempt = 1; attempt <= 5; attempt++) {
      const delay = calculateBackoff(attempt, 100, 2000);
      const maxPossible = Math.min(2000, 100 * Math.pow(2, attempt - 1));
      expect(delay).toBeGreaterThanOrEqual(0);
      expect(delay).toBeLessThanOrEqual(maxPossible);
    }
  });

  it('should handle concurrent retry operations with transient failures gracefully', async () => {
    let callCount = 0;
    const flakyAsyncWork = async () => {
      callCount++;
      if (callCount < 3) {
        const err: any = new Error('Transient 503 Service Unavailable');
        err.statusCode = 503;
        throw err;
      }
      return 'recovered_data';
    };

    const result = await withRetry(flakyAsyncWork, {
      maxAttempts: 4,
      baseDelayMs: 10,
      maxDelayMs: 50,
    });

    expect(result).toBe('recovered_data');
    expect(callCount).toBe(3);
  });

  it('should maintain trace and tenant context across deep async chains', async () => {
    await runWithContext(
      {
        requestId: 'req-perf-123',
        traceId: '00001111222233334444555566667777',
        userId: 'usr-ctx-1',
      },
      async () => {
        await new Promise((resolve) => setTimeout(resolve, 10));
        const ctx = getContext();
        expect(ctx?.requestId).toBe('req-perf-123');
        expect(ctx?.traceId).toBe('00001111222233334444555566667777');
        expect(ctx?.userId).toBe('usr-ctx-1');
      }
    );
  });
});
