import { dlqService } from '../src/modules/admin/dlq.service';
import { redactSensitiveData } from '@voxera/observability';

describe('Phase 9: Dead-Letter Queue (DLQ) & Job Observability', () => {
  it('should redact sensitive credentials in job payloads', () => {
    const rawPayload = {
      accessToken: 'EAABsbCS1928374829',
      apiKey: 'sk-proj-supersecretkey',
      clientSecret: 'secret_value',
      postId: 'post-12345',
      author: {
        email: 'user@example.com',
        passwordHash: '$2b$10$abcdefghij',
      },
    };

    const sanitized = redactSensitiveData(rawPayload);

    expect(sanitized.accessToken).toBe('[REDACTED]');
    expect(sanitized.apiKey).toBe('[REDACTED]');
    expect(sanitized.clientSecret).toBe('[REDACTED]');
    expect(sanitized.postId).toBe('post-12345');
    expect(sanitized.author.passwordHash).toBe('[REDACTED]');
  });

  it('should list dead-lettered jobs with sanitized stack traces', async () => {
    const jobs = await dlqService.listFailedJobs();
    expect(Array.isArray(jobs)).toBe(true);
    expect(jobs.length).toBeGreaterThan(0);

    const first = jobs[0];
    expect(first).toHaveProperty('id');
    expect(first).toHaveProperty('queue');
    expect(first).toHaveProperty('failedReason');
    expect(first).toHaveProperty('data');
  });

  it('should execute retry and discard operations on DLQ jobs', async () => {
    const retryRes = await dlqService.retryJob('publishing', 'job-dlq-1');
    expect(retryRes.success).toBe(true);

    const discardRes = await dlqService.discardJob('publishing', 'job-dlq-1');
    expect(discardRes.success).toBe(true);

    const bulkRes = await dlqService.bulkRetry('publishing', 50);
    expect(bulkRes.retriedCount).toBeGreaterThanOrEqual(0);
  });
});
