import { ServiceCheckModel, STATUS_COMPONENTS, type ComponentState } from '@voxera/db/models/service-check.model';
import { IncidentModel } from '@voxera/db/models/incident.model';

export const UPTIME_TARGET = 99.9;
const DAY = 86_400_000;
/** A component with no check for this long is shown as unknown, not as up. */
const STALE_MS = 5 * 60_000;

export const COMPONENT_LABELS: Record<string, string> = {
  api: 'API',
  web: 'Web app',
  publishing: 'Publishing and scheduling',
  inbox: 'Inbox and notifications',
  database: 'Database',
  queue: 'Background jobs',
};

/** Uptime counts outage minutes as down; degraded minutes still count as up. */
export function uptimePercent(counts: { total: number; outage: number }): number | null {
  if (!counts.total) return null;
  return Math.round(((counts.total - counts.outage) / counts.total) * 10000) / 100;
}

export function overallState(states: Array<ComponentState | 'unknown'>): 'operational' | 'degraded' | 'outage' | 'unknown' {
  if (states.includes('outage')) return 'outage';
  if (states.includes('degraded')) return 'degraded';
  if (states.length && states.every((s) => s === 'unknown')) return 'unknown';
  return 'operational';
}

let cache: { at: number; data: unknown } | null = null;

export async function getPublicStatus(now = new Date()) {
  if (cache && now.getTime() - cache.at < 30_000) return cache.data;
  const since = new Date(now.getTime() - 90 * DAY);

  const [latest, daily, incidents] = await Promise.all([
    ServiceCheckModel.aggregate<{ _id: string; state: ComponentState; checkedAt: Date }>([
      { $match: { checkedAt: { $gte: new Date(now.getTime() - DAY) } } },
      { $sort: { checkedAt: -1 } },
      { $group: { _id: '$component', state: { $first: '$state' }, checkedAt: { $first: '$checkedAt' } } },
    ]),
    ServiceCheckModel.aggregate<{ _id: { component: string; day: string }; total: number; outage: number; degraded: number }>([
      { $match: { checkedAt: { $gte: since } } },
      {
        $group: {
          _id: { component: '$component', day: { $dateToString: { format: '%Y-%m-%d', date: '$checkedAt' } } },
          total: { $sum: 1 },
          outage: { $sum: { $cond: [{ $eq: ['$state', 'outage'] }, 1, 0] } },
          degraded: { $sum: { $cond: [{ $eq: ['$state', 'degraded'] }, 1, 0] } },
        },
      },
    ]),
    IncidentModel.find({ $or: [{ status: { $ne: 'resolved' } }, { startedAt: { $gte: new Date(now.getTime() - 14 * DAY) } }] })
      .sort({ startedAt: -1 })
      .limit(20)
      .select('title impact status components updates.status updates.body updates.at startedAt resolvedAt')
      .lean(),
  ]);

  const components = STATUS_COMPONENTS.map((component) => {
    const last = latest.find((l) => l._id === component);
    const state: ComponentState | 'unknown' = last && now.getTime() - new Date(last.checkedAt).getTime() < STALE_MS ? last.state : 'unknown';
    const days = daily.filter((d) => d._id.component === component);
    const totals = days.reduce((acc, d) => ({ total: acc.total + d.total, outage: acc.outage + d.outage }), { total: 0, outage: 0 });
    const history = Array.from({ length: 90 }, (_, i) => {
      const date = new Date(now.getTime() - (89 - i) * DAY).toISOString().slice(0, 10);
      const d = days.find((x) => x._id.day === date);
      if (!d) return { date, state: 'nodata' as const, uptime: null };
      const worst: ComponentState = d.outage ? 'outage' : d.degraded ? 'degraded' : 'operational';
      return { date, state: worst, uptime: uptimePercent(d) };
    });
    return { id: component, name: COMPONENT_LABELS[component], state, uptime90d: uptimePercent(totals), history };
  });

  const data = {
    updatedAt: now.toISOString(),
    target: UPTIME_TARGET,
    overall: overallState(components.map((c) => c.state)),
    components,
    incidents: incidents.map((i) => ({ ...i, id: String(i._id), _id: undefined })),
  };
  cache = { at: now.getTime(), data };
  return data;
}

export function resetStatusCache() {
  cache = null;
}
