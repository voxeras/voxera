import type { NextFunction, Request, Response } from 'express';
import { ApiLatencyModel, LATENCY_BUCKETS_MS } from '@voxera/db/models/api-latency.model';

/** Requests that are slow by design (uploads, exports, streams) or not user-facing don't count. */
const EXCLUDED = [/^\/health/, /upload/i, /export/i, /\/stream\b/, /\/events\b/, /^\/metrics/];

export function bucketFor(ms: number): number {
  const i = LATENCY_BUCKETS_MS.findIndex((upper) => ms <= upper);
  return i === -1 ? LATENCY_BUCKETS_MS.length : i;
}

const hourOf = (t: number) => new Date(Math.floor(t / 3_600_000) * 3_600_000);

/**
 * Counts request durations in memory per hour and bucket, and adds them to the
 * `api_latency` collection once a minute (one small upsert per hour touched).
 */
export class LatencyRecorder {
  private pending = new Map<number, number[]>();
  private timer: NodeJS.Timeout | null = null;

  constructor(private readonly service = 'api', private readonly now = () => Date.now()) {}

  record(ms: number, at = this.now()) {
    const hour = hourOf(at).getTime();
    let counts = this.pending.get(hour);
    if (!counts) {
      counts = Array(LATENCY_BUCKETS_MS.length + 1).fill(0);
      this.pending.set(hour, counts);
    }
    counts[bucketFor(ms)] += 1;
  }

  middleware() {
    return (req: Request, res: Response, next: NextFunction) => {
      if (req.method === 'OPTIONS' || EXCLUDED.some((r) => r.test(req.path))) return next();
      const start = process.hrtime.bigint();
      res.on('finish', () => {
        if (String(res.getHeader('content-type') || '').includes('text/event-stream')) return;
        this.record(Number(process.hrtime.bigint() - start) / 1e6);
      });
      next();
    };
  }

  async flush(): Promise<void> {
    const batch = this.pending;
    this.pending = new Map();
    await Promise.all(
      [...batch].map(([hour, counts]) => {
        const inc: Record<string, number> = { total: counts.reduce((a, b) => a + b, 0) };
        counts.forEach((n, i) => {
          if (n) inc[`counts.${i}`] = n;
        });
        return ApiLatencyModel.updateOne(
          { service: this.service, hour: new Date(hour) },
          { $inc: inc, $setOnInsert: { service: this.service, hour: new Date(hour) } },
          { upsert: true }
        ).catch(() => {
          // Put the counts back so a database blip doesn't lose them.
          const again = this.pending.get(hour) || Array(counts.length).fill(0);
          counts.forEach((n, i) => (again[i] += n));
          this.pending.set(hour, again);
        });
      })
    );
  }

  start(intervalMs = 60_000) {
    this.timer = setInterval(() => void this.flush(), intervalMs);
    this.timer.unref();
  }

  async stop() {
    if (this.timer) clearInterval(this.timer);
    await this.flush();
  }
}

export const latencyRecorder = new LatencyRecorder();
