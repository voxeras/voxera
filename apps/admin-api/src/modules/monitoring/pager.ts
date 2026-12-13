import type { ComponentResult } from './evaluate';

type Log = { error: (o: unknown, m?: string) => void; info: (o: unknown, m?: string) => void };

export interface PagerConfig {
  /** PagerDuty Events API v2 integration ("routing") key. */
  pagerDutyRoutingKey?: string;
  /** Opsgenie API integration key. */
  opsgenieApiKey?: string;
  /** https://api.opsgenie.com, or https://api.eu.opsgenie.com for EU accounts. */
  opsgenieApiUrl?: string;
  adminUrl?: string;
  fetchImpl?: typeof fetch;
  logger: Log;
}

const LABELS: Record<string, string> = { api: 'API', web: 'Web app', publishing: 'Publishing', inbox: 'Inbox', database: 'Database', queue: 'Job queue' };

/** One open page per component, so repeated outages update the same incident. */
export const dedupKey = (component: string) => `voxera-${component}-outage`;

/**
 * Pages the on-call engineer when a component goes into outage (SEV-1 in the incident
 * runbook) and resolves the page when it recovers. Degraded components only go to Slack.
 * Does nothing unless a PagerDuty or Opsgenie key is set.
 */
export class Pager {
  constructor(private readonly config: PagerConfig) {}

  get enabled(): boolean {
    return Boolean(this.config.pagerDutyRoutingKey || this.config.opsgenieApiKey);
  }

  /** `previous` is each component's state before this round; `changed` are the ones that moved. */
  async handle(previous: Record<string, string>, changed: ComponentResult[]): Promise<void> {
    if (!this.enabled) return;
    for (const c of changed) {
      if (c.state === 'outage' && previous[c.component] !== 'outage') await this.trigger(c);
      else if (previous[c.component] === 'outage' && c.state !== 'outage') await this.resolve(c);
    }
  }

  private summary(c: ComponentResult) {
    return `Voxera ${LABELS[c.component] || c.component} is down${c.detail ? `: ${c.detail}` : ''}`;
  }

  private async trigger(c: ComponentResult) {
    if (this.config.pagerDutyRoutingKey) {
      await this.send('PagerDuty', 'https://events.pagerduty.com/v2/enqueue', {}, {
        routing_key: this.config.pagerDutyRoutingKey,
        event_action: 'trigger',
        dedup_key: dedupKey(c.component),
        payload: { summary: this.summary(c), source: 'voxera-admin-monitor', severity: 'critical', component: c.component },
        links: this.config.adminUrl ? [{ href: this.config.adminUrl, text: 'Admin console' }] : undefined,
      });
    }
    if (this.config.opsgenieApiKey) {
      await this.send('Opsgenie', `${this.opsgenieBase()}/v2/alerts`, this.opsgenieHeaders(), {
        message: this.summary(c).slice(0, 130),
        alias: dedupKey(c.component),
        priority: 'P1',
        source: 'voxera-admin-monitor',
        tags: ['voxera', 'sev1', c.component],
        details: { component: c.component, detail: c.detail || '', adminUrl: this.config.adminUrl || '' },
      });
    }
  }

  private async resolve(c: ComponentResult) {
    if (this.config.pagerDutyRoutingKey) {
      await this.send('PagerDuty', 'https://events.pagerduty.com/v2/enqueue', {}, {
        routing_key: this.config.pagerDutyRoutingKey,
        event_action: 'resolve',
        dedup_key: dedupKey(c.component),
      });
    }
    if (this.config.opsgenieApiKey) {
      await this.send(
        'Opsgenie',
        `${this.opsgenieBase()}/v2/alerts/${encodeURIComponent(dedupKey(c.component))}/close?identifierType=alias`,
        this.opsgenieHeaders(),
        { source: 'voxera-admin-monitor', note: `${LABELS[c.component] || c.component} is ${c.state} again` }
      );
    }
  }

  private opsgenieBase() {
    return (this.config.opsgenieApiUrl || 'https://api.opsgenie.com').replace(/\/$/, '');
  }

  private opsgenieHeaders() {
    return { Authorization: `GenieKey ${this.config.opsgenieApiKey}` };
  }

  private async send(provider: string, url: string, headers: Record<string, string>, body: unknown) {
    try {
      const res = await (this.config.fetchImpl || fetch)(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(5000),
      });
      if (!res.ok) this.config.logger.error({ provider, status: res.status }, 'Pager rejected the event');
    } catch (err) {
      this.config.logger.error({ provider, err }, 'Pager unreachable');
    }
  }
}
