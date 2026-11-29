import { HealthCheckManager, defaultMetricsRegistry, formatPrometheusMetrics } from '@voxera/observability';

describe('Phase 9: Health Probes & Prometheus Metrics', () => {
  it('should evaluate liveness probe accurately', () => {
    const manager = new HealthCheckManager('voxera-api', '0.1.0');
    const live = manager.checkLiveness();

    expect(live.status).toBe('ok');
    expect(live.service).toBe('voxera-api');
    expect(typeof live.uptime).toBe('number');
  });

  it('should evaluate readiness probe with dependency latencies', async () => {
    const manager = new HealthCheckManager('voxera-api', '0.1.0');

    manager.register('db', async () => ({ status: 'healthy', latencyMs: 2 }));
    manager.register('cache', async () => ({ status: 'healthy', latencyMs: 1 }));

    const report = await manager.checkReadiness();
    expect(report.status).toBe('healthy');
    expect(report.dependencies.db.latencyMs).toBe(2);
    expect(report.dependencies.cache.status).toBe('healthy');
  });

  it('should format metrics in standard Prometheus text format', () => {
    const testCounter = defaultMetricsRegistry.counter('test_requests_total', 'Total test requests', ['method']);
    testCounter.inc({ method: 'GET' }, 5);
    testCounter.inc({ method: 'POST' }, 2);

    const output = formatPrometheusMetrics(defaultMetricsRegistry);

    expect(output).toContain('# HELP test_requests_total Total test requests');
    expect(output).toContain('# TYPE test_requests_total counter');
    expect(output).toContain('test_requests_total{method="GET"} 5');
    expect(output).toContain('test_requests_total{method="POST"} 2');
  });
});
