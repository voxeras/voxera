import mongoose from 'mongoose';
import type Redis from 'ioredis';

export interface DependencyStatus {
  name: string;
  status: 'up' | 'down';
  latencyMs: number;
  detail?: string;
}

async function timed(name: string, check: () => Promise<string | void>): Promise<DependencyStatus> {
  const started = Date.now();
  try {
    const detail = await check();
    return { name, status: 'up', latencyMs: Date.now() - started, ...(detail ? { detail } : {}) };
  } catch (err) {
    return { name, status: 'down', latencyMs: Date.now() - started, detail: err instanceof Error ? err.message : String(err) };
  }
}

/** Platform-wide health as seen from the admin console: shared stores plus every Voxera service. */
export class HealthService {
  constructor(
    private readonly redis: Pick<Redis, 'ping'> | null,
    private readonly services: Array<{ name: string; url: string }>,
    private readonly fetchImpl: typeof fetch = fetch
  ) {}

  async dependencies(): Promise<DependencyStatus[]> {
    return Promise.all([
      timed('MongoDB', async () => {
        if (mongoose.connection.readyState !== 1) throw new Error('Not connected');
        await mongoose.connection.db!.admin().ping();
      }),
      timed('Redis', async () => {
        if (!this.redis) throw new Error('Not configured');
        await this.redis.ping();
      }),
    ]);
  }

  async serviceStatus(): Promise<DependencyStatus[]> {
    return Promise.all(
      this.services.map((svc) =>
        timed(svc.name, async () => {
          const res = await this.fetchImpl(svc.url, { signal: AbortSignal.timeout(4000) });
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          return svc.url;
        })
      )
    );
  }

  async overview() {
    const [dependencies, services] = await Promise.all([this.dependencies(), this.serviceStatus()]);
    const all = [...dependencies, ...services];
    const down = all.filter((d) => d.status === 'down').length;
    return {
      status: down === 0 ? 'healthy' : dependencies.some((d) => d.status === 'down') ? 'unhealthy' : 'degraded',
      checkedAt: new Date().toISOString(),
      dependencies,
      services,
      console: {
        uptimeSeconds: Math.floor(process.uptime()),
        nodeVersion: process.version,
        memoryRssMb: Math.round(process.memoryUsage().rss / 1024 / 1024),
      },
    };
  }
}
