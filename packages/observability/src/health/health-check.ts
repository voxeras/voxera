import type { DependencyCheckFn, DependencyHealthResult, DependencyStatus } from './dependency-checks';

export interface SystemHealthReport {
  status: 'healthy' | 'degraded' | 'unhealthy';
  service: string;
  version: string;
  uptimeSeconds: number;
  timestamp: string;
  dependencies: Record<string, DependencyHealthResult>;
}

export class HealthCheckManager {
  private checks = new Map<string, DependencyCheckFn>();

  constructor(
    private readonly service: string,
    private readonly version = '0.1.0'
  ) {}

  public register(name: string, checkFn: DependencyCheckFn): this {
    this.checks.set(name, checkFn);
    return this;
  }

  /**
   * Evaluates simple liveness probe.
   */
  public checkLiveness(): { status: 'ok'; service: string; timestamp: string; uptime: number } {
    return {
      status: 'ok',
      service: this.service,
      timestamp: new Date().toISOString(),
      uptime: Math.floor(process.uptime()),
    };
  }

  /**
   * Evaluates deep readiness probe across all registered dependencies.
   */
  public async checkReadiness(): Promise<SystemHealthReport> {
    const dependencies: Record<string, DependencyHealthResult> = {};
    let overallStatus: DependencyStatus = 'healthy';

    const entries = Array.from(this.checks.entries());
    const results = await Promise.all(
      entries.map(async ([name, checkFn]) => {
        try {
          const res = await checkFn();
          return { name, res };
        } catch (err) {
          return {
            name,
            res: {
              status: 'unhealthy' as DependencyStatus,
              latencyMs: 0,
              message: err instanceof Error ? err.message : 'Unknown check error',
            },
          };
        }
      })
    );

    for (const { name, res } of results) {
      dependencies[name] = res;
      if (res.status === 'unhealthy') {
        overallStatus = 'unhealthy';
      } else if (res.status === 'degraded' && overallStatus !== 'unhealthy') {
        overallStatus = 'degraded';
      }
    }

    return {
      status: overallStatus,
      service: this.service,
      version: this.version,
      uptimeSeconds: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
      dependencies,
    };
  }
}
