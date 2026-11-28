import type { ComponentState, StatusComponent } from '@voxera/db/models/service-check.model';
import type { DependencyStatus } from '../health/health.service';
import type { QueueStats, StuckJob } from '../queues/queue.service';

export interface ComponentResult {
  component: StatusComponent;
  state: ComponentState;
  latencyMs: number | null;
  detail?: string;
}

/** Thresholds behind each grade, in one place so they're easy to tune. */
export const THRESHOLDS = {
  slowServiceMs: 2000,
  publishingBacklogDegraded: 500,
  inboxBacklogDegraded: 1000,
};

const PUBLISHING_QUEUES = ['publishing', 'scheduler', 'scheduling', 'publish-retry'];
const INBOX_QUEUES = ['social-webhooks', 'realtime-notification'];

function fromDependency(component: StatusComponent, dep: DependencyStatus | undefined): ComponentResult {
  if (!dep) return { component, state: 'outage', latencyMs: null, detail: 'Not checked' };
  if (dep.status === 'down') return { component, state: 'outage', latencyMs: dep.latencyMs, detail: dep.detail };
  if (dep.latencyMs > THRESHOLDS.slowServiceMs) return { component, state: 'degraded', latencyMs: dep.latencyMs, detail: 'Responding slowly' };
  return { component, state: 'operational', latencyMs: dep.latencyMs };
}

function fromQueues(component: StatusComponent, names: string[], queues: QueueStats[], stuck: StuckJob[], backlogLimit: number, queueReachable: boolean): ComponentResult {
  if (!queueReachable) return { component, state: 'outage', latencyMs: null, detail: 'Job queue unreachable' };
  const relevant = queues.filter((q) => names.includes(q.name));
  if (relevant.some((q) => q.isPaused)) return { component, state: 'outage', latencyMs: null, detail: `Paused: ${relevant.filter((q) => q.isPaused).map((q) => q.name).join(', ')}` };
  const backlog = relevant.reduce((n, q) => n + q.waiting, 0);
  const stuckHere = stuck.filter((j) => names.includes(j.queue)).length;
  if (stuckHere > 0) return { component, state: 'degraded', latencyMs: null, detail: `${stuckHere} job(s) running for over 5 minutes` };
  if (backlog > backlogLimit) return { component, state: 'degraded', latencyMs: null, detail: `${backlog} jobs waiting` };
  return { component, state: 'operational', latencyMs: null };
}

/**
 * Grades each public component from one round of checks. "Delayed" jobs are
 * scheduled posts waiting for their time, so they don't count as backlog.
 */
export function evaluateComponents(input: {
  dependencies: DependencyStatus[];
  services: DependencyStatus[];
  queues: QueueStats[];
  stuck: StuckJob[];
}): ComponentResult[] {
  const dep = (name: string) => input.dependencies.find((d) => d.name === name);
  const svc = (name: string) => input.services.find((d) => d.name === name);
  const redisUp = dep('Redis')?.status === 'up';
  return [
    fromDependency('api', svc('Customer API')),
    fromDependency('web', svc('Customer web')),
    fromDependency('database', dep('MongoDB')),
    fromDependency('queue', dep('Redis')),
    fromQueues('publishing', PUBLISHING_QUEUES, input.queues, input.stuck, THRESHOLDS.publishingBacklogDegraded, redisUp),
    fromQueues('inbox', INBOX_QUEUES, input.queues, input.stuck, THRESHOLDS.inboxBacklogDegraded, redisUp),
  ];
}

/** Components whose state changed since the last round. */
export function transitions(previous: Record<string, ComponentState>, current: ComponentResult[]) {
  return current.filter((c) => previous[c.component] !== undefined && previous[c.component] !== c.state);
}
