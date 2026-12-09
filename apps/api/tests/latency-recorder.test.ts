import express from 'express';
import request from 'supertest';
import { ApiLatencyModel, bucketCounts } from '@voxera/db/models/api-latency.model';
import { bucketFor, LatencyRecorder } from '../src/common/middleware/latency-recorder';

describe('latency recorder', () => {
  beforeEach(() => jest.restoreAllMocks());

  it('puts durations in the right bucket, with an overflow bucket', () => {
    expect(bucketFor(10)).toBe(0);
    expect(bucketFor(25)).toBe(0);
    expect(bucketFor(26)).toBe(1);
    expect(bucketFor(480)).toBe(6);
    expect(bucketFor(60_000)).toBe(14);
  });

  it('adds one hour of counts with a single upsert per hour', async () => {
    const update = jest.spyOn(ApiLatencyModel, 'updateOne').mockResolvedValue({} as never);
    const r = new LatencyRecorder('api');
    const t = Date.UTC(2026, 11, 4, 10, 30);
    r.record(20, t);
    r.record(30, t);
    r.record(40, t);
    r.record(20, t + 3_600_000);
    await r.flush();
    expect(update).toHaveBeenCalledTimes(2);
    const [filter, change] = update.mock.calls[0]!;
    expect(filter).toEqual({ service: 'api', hour: new Date(Date.UTC(2026, 11, 4, 10)) });
    expect((change as any).$inc).toEqual({ total: 3, 'counts.0': 1, 'counts.1': 2 });
    await r.flush();
    expect(update).toHaveBeenCalledTimes(2);
  });

  it('keeps counts for the next flush if the database write fails', async () => {
    const update = jest.spyOn(ApiLatencyModel, 'updateOne').mockRejectedValueOnce(new Error('down') as never).mockResolvedValue({} as never);
    const r = new LatencyRecorder('api');
    r.record(20, Date.UTC(2026, 11, 4, 10));
    await r.flush();
    await r.flush();
    expect(update).toHaveBeenCalledTimes(2);
    expect((update.mock.calls[1]![1] as any).$inc.total).toBe(1);
  });

  it('times normal requests and skips health checks, uploads and preflight', async () => {
    const r = new LatencyRecorder('api');
    const record = jest.spyOn(r, 'record');
    const app = express();
    app.use(r.middleware());
    app.all('*', (_req, res) => res.json({ ok: true }));
    await request(app).get('/api/posts');
    await request(app).get('/health/live');
    await request(app).post('/api/media/upload-url');
    await request(app).options('/api/posts');
    expect(record).toHaveBeenCalledTimes(1);
  });

  it('reads stored counts as an array', () => {
    expect(bucketCounts({ '0': 2, '14': 1 })).toEqual([2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1]);
    expect(bucketCounts(undefined)).toHaveLength(15);
  });
});
