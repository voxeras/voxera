import type Redis from 'ioredis';
import { ServiceCheckModel, type ComponentState } from '@voxera/db/models/service-check.model';
import type { HealthService } from '../health/health.service';
import type { QueueService } from '../queues/queue.service';
import { evaluateComponents, transitions, type ComponentResult } from './evaluate';
import type { Pager } from './pager';

const LOCK_KEY = 'voxera:monitor:lock';
const STATE_KEY = 'voxera:monitor:state';

type Log = { info: (o: unknown, m?: string) => void; warn: (o: unknown, m?: string) => void; error: (o: unknown, m?: string) => void };

const LABELS: Record<string, string> = { api: 'API', web: 'Web app', publishing: 'Publishing', inbox: 'Inbox', database: 'Database', queue: 'Job queue' };
const ICON: Record<ComponentState, string> = { operational: '✅', degraded: '⚠️', outage: '🔴' };

/**
 * Once a minute: grade every public component, store the result for uptime and the
 * status page, and alert Slack when a component changes state. A Redis lock makes
 * sure only one admin-api instance runs each round.
 */
export class Monitor {
  private timer: NodeJS.Timeout | null = null;

  constructor(
    private readonly deps: {
      redis: Pick<Redis, 'set' | 'hgetall' | 'hset'>;
      health: HealthService;
      queues: QueueService;
      alertWebhookUrl?: string;
      adminUrl?: string;
      logger: Log;
      fetchImpl?: typeof fetch;
      /** Pages on-call for outages (PagerDuty / Opsgenie). Optional. */
      pager?: Pager;
    }
  ) {}

  start(intervalMs = 60_000) {
    const tick = () => this.runOnce().catch((err) => this.deps.logger.error({ err }, 'Monitor round failed'));
    tick();
    this.timer = setInterval(tick, intervalMs);
    this.timer.unref();
  }

  stop() {
    if (this.timer) clearInterval(this.timer);
  }

  async runOnce(now = new Date()): Promise<ComponentResult[] | null> {
    const got = await this.deps.redis.set(LOCK_KEY, String(process.pid), 'PX', 55_000, 'NX');
    if (!got) return null;

    const [overview, queues, stuck] = await Promise.all([
      this.deps.health.overview(),
      this.deps.queues.stats().catch(() => []),
      this.deps.queues.stuck().catch(() => []),
    ]);
    const results = evaluateComponents({ dependencies: overview.dependencies, services: overview.services, queues, stuck });

    await ServiceCheckModel.insertMany(results.map((r) => ({ ...r, checkedAt: now })));

    const previous = (await this.deps.redis.hgetall(STATE_KEY)) as Record<string, ComponentState>;
    const changed = transitions(previous, results);
    await this.deps.redis.hset(STATE_KEY, Object.fromEntries(results.map((r) => [r.component, r.state])));
    if (changed.length) {
      await this.alert(changed);
      await this.deps.pager?.handle(previous, changed);
    }
    return results;
  }

  private async alert(changed: ComponentResult[]) {
    const lines = changed.map((c) => `${ICON[c.state]} *${LABELS[c.component] || c.component}* is ${c.state}${c.detail ? ` (${c.detail})` : ''}`);
    this.deps.logger.warn({ changed }, 'Component state changed');
    if (!this.deps.alertWebhookUrl) return;
    const text = [...lines, this.deps.adminUrl ? `<${this.deps.adminUrl}|Open the admin console>` : ''].filter(Boolean).join('\n');
    try {
      const res = await (this.deps.fetchImpl || fetch)(this.deps.alertWebhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
        signal: AbortSignal.timeout(5000),
      });
      if (!res.ok) this.deps.logger.error({ status: res.status }, 'Alert webhook rejected the message');
    } catch (err) {
      this.deps.logger.error({ err }, 'Alert webhook unreachable');
    }
  }
}
