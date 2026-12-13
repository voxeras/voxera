import {
  normalizePlanSlug,
  PLAN_SUPPORT_TIER,
  SUPPORT_TIERS,
  supportDueDates,
  type PlanSlug,
  type SupportPriority,
  type SupportTierId,
} from '@voxera/constants';
import { SubscriptionModel } from '@voxera/db/models/subscription.model';
import { OrganizationModel } from '@voxera/db/models/organization.model';
import { SupportTicketModel, type ISupportTicketDocument } from '@voxera/db/models/support-ticket.model';
import { logger } from '../../logger';

const HOUR = 3_600_000;
/** A target is "at risk" in its last quarter (at least the last hour). */
const AT_RISK_SHARE = 0.25;

/** The customer's plan right now (tickets without a customer get the community tier). */
export async function planForOrganization(organizationId?: string | null): Promise<PlanSlug> {
  if (!organizationId) return 'free';
  const sub = await SubscriptionModel.findOne({ organizationId, deletedAt: null }).select('planId status').lean();
  const fromSub = sub && sub.status !== 'canceled' ? normalizePlanSlug(sub.planId) : null;
  if (fromSub) return fromSub;
  const org = await OrganizationModel.findById(organizationId).select('planId').lean();
  return normalizePlanSlug((org as { planId?: string } | null)?.planId) || 'free';
}

/** SLA fields for a new ticket (or a priority change, measured from when it opened). */
export function slaFields(plan: PlanSlug, priority: SupportPriority, openedAt: Date) {
  const tierId = PLAN_SUPPORT_TIER[plan];
  return { planSlug: plan, supportTier: tierId, tierRank: SUPPORT_TIERS[tierId].rank, ...supportDueDates(tierId, priority, openedAt) };
}

export type TargetState = 'met' | 'missed' | 'breached' | 'at_risk' | 'on_track' | 'none';

type SlaTicket = Pick<
  ISupportTicketDocument,
  'status' | 'createdAt' | 'resolvedAt' | 'firstRespondedAt' | 'firstResponseDueAt' | 'resolutionDueAt'
>;

function targetState(openedAt: Date, dueAt: Date | undefined, doneAt: Date | undefined, now: Date): TargetState {
  if (!dueAt) return 'none';
  const due = new Date(dueAt).getTime();
  if (doneAt) return new Date(doneAt).getTime() <= due ? 'met' : 'missed';
  if (now.getTime() > due) return 'breached';
  const window = due - new Date(openedAt).getTime();
  return due - now.getTime() <= Math.max(HOUR, window * AT_RISK_SHARE) ? 'at_risk' : 'on_track';
}

/** Where a ticket stands against both targets, and the next deadline that matters. */
export function slaState(t: SlaTicket, now = new Date()) {
  const firstResponse = targetState(t.createdAt, t.firstResponseDueAt, t.firstRespondedAt, now);
  const resolution = targetState(t.createdAt, t.resolutionDueAt, t.status === 'resolved' ? t.resolvedAt : undefined, now);
  const open = (s: TargetState) => s === 'breached' || s === 'at_risk' || s === 'on_track';
  const nextDueAt = open(firstResponse) ? t.firstResponseDueAt : open(resolution) ? t.resolutionDueAt : null;
  const worst: TargetState = [firstResponse, resolution].includes('breached') ? 'breached' : [firstResponse, resolution].includes('at_risk') ? 'at_risk' : 'on_track';
  return { firstResponse, resolution, nextDueAt: nextDueAt || null, worst };
}

async function sendSlack(text: string) {
  const url = process.env.ALERT_SLACK_WEBHOOK_URL;
  if (!url) return false;
  try {
    const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text }), signal: AbortSignal.timeout(10_000) });
    return res.ok;
  } catch (err) {
    logger.warn({ err }, 'SLA Slack alert failed');
    return false;
  }
}

/**
 * Marks targets that passed their due time and alerts staff once per breach. Each ticket is
 * claimed with a conditional update, so several ops-api instances never alert twice.
 */
export async function checkSlaBreaches(now = new Date(), notify: (text: string) => Promise<unknown> = sendSlack) {
  const open = { status: { $in: ['open', 'pending'] } };
  const lines: string[] = [];
  const kinds = [
    { due: 'firstResponseDueAt', done: 'firstRespondedAt', mark: 'firstResponseBreachedAt', label: 'first reply' },
    { due: 'resolutionDueAt', done: 'resolvedAt', mark: 'resolutionBreachedAt', label: 'resolution' },
  ] as const;
  for (const k of kinds) {
    for (let i = 0; i < 200; i++) {
      const t = await SupportTicketModel.findOneAndUpdate(
        { ...open, [k.due]: { $lt: now }, [k.done]: null, [k.mark]: null } as Record<string, unknown>,
        {
          $set: { [k.mark]: now },
          $push: { entries: { at: now, kind: 'sla', body: `SLA target missed: ${k.label}` } },
        },
        { returnDocument: 'after' }
      ).lean();
      if (!t) break;
      const tier = t.supportTier ? SUPPORT_TIERS[t.supportTier as SupportTierId]?.name : null;
      lines.push(`#${t.number} ${t.subject} (${tier || 'no tier'}, ${t.priority}): ${k.label} target missed${t.assigneeEmail ? `, assigned to ${t.assigneeEmail}` : ', unassigned'}`);
    }
  }
  if (lines.length) await notify(`:rotating_light: Support SLA breached on ${lines.length} ticket${lines.length === 1 ? '' : 's'}:\n${lines.join('\n')}`);
  return { breached: lines.length };
}

/** Far-future stand-in so tickets with nothing due sort after everything else. */
export const NOTHING_DUE = new Date('9999-12-31T00:00:00.000Z');

/**
 * Gives tickets opened before SLAs existed their targets (from the customer's plan and the
 * ticket's priority, measured from when it opened). Targets already missed are marked quietly:
 * nobody is alerted about history.
 */
export async function backfillSla(now = new Date()) {
  await SupportTicketModel.updateMany({ status: 'resolved', nextDueAt: null }, { $set: { nextDueAt: NOTHING_DUE } }, { timestamps: false });
  const legacy = await SupportTicketModel.find({ status: { $in: ['open', 'pending'] }, supportTier: null }).select('organizationId priority createdAt firstRespondedAt').limit(5000).lean();
  for (const t of legacy) {
    const sla = slaFields(await planForOrganization(t.organizationId), t.priority as SupportPriority, new Date(t.createdAt));
    const next = t.firstRespondedAt ? sla.resolutionDueAt : sla.firstResponseDueAt;
    await SupportTicketModel.updateOne(
      { _id: t._id, supportTier: null },
      {
        $set: {
          ...sla,
          nextDueAt: next,
          ...(sla.firstResponseDueAt < now && !t.firstRespondedAt ? { firstResponseBreachedAt: now } : {}),
          ...(sla.resolutionDueAt < now ? { resolutionBreachedAt: now } : {}),
        },
      },
      // Backfilling isn't activity: leave "updated" alone.
      { timestamps: false }
    );
  }
  return { backfilled: legacy.length };
}

/** Backfills older tickets, then runs the breach check every minute until the process stops. */
export function startSlaWatch(intervalMs = 60_000) {
  backfillSla().catch((err) => logger.error({ err }, 'SLA backfill failed'));
  const timer = setInterval(() => {
    checkSlaBreaches().catch((err) => logger.error({ err }, 'SLA breach check failed'));
  }, intervalMs);
  timer.unref();
  return () => clearInterval(timer);
}

function median(values: number[]) {
  if (!values.length) return null;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

export interface SlaReportRow {
  organizationId: string;
  organizationName: string | null;
  tier: string | null;
  tickets: number;
  firstResponse: { met: number; missed: number; pending: number; medianHours: number | null };
  resolution: { met: number; missed: number; pending: number; medianHours: number | null };
  /** Tickets with both targets settled that met both, as a share of those settled. */
  compliancePercent: number | null;
  targetPercent: number | null;
  passed: boolean | null;
  breaches: Array<{ number: number; subject: string; priority: string; target: 'first reply' | 'resolution' }>;
}

/** One month of tickets per customer: how many targets were met, and the misses by ticket. */
export async function buildSlaReport(month: string, opts: { organizationId?: string; tier?: string } = {}, now = new Date()) {
  const start = new Date(`${month}-01T00:00:00.000Z`);
  const end = new Date(start);
  end.setUTCMonth(end.getUTCMonth() + 1);
  const filter: Record<string, unknown> = { createdAt: { $gte: start, $lt: end }, organizationId: { $ne: null } };
  if (opts.organizationId) filter.organizationId = opts.organizationId;
  if (opts.tier) filter.supportTier = opts.tier;
  const tickets = await SupportTicketModel.find(filter).select('-entries -description').lean();
  const orgIds = [...new Set(tickets.map((t) => t.organizationId!).filter(Boolean))];
  const orgs = await OrganizationModel.find({ _id: { $in: orgIds } }).select('name').lean();
  const names = new Map(orgs.map((o) => [String(o._id), o.name as string]));

  const rows = new Map<string, SlaReportRow & { _fr: number[]; _res: number[]; _settled: number; _both: number }>();
  for (const t of tickets) {
    const id = t.organizationId!;
    let r = rows.get(id);
    if (!r) {
      const tierId = (t.supportTier as SupportTierId) || null;
      r = {
        organizationId: id,
        organizationName: names.get(id) || null,
        tier: tierId ? SUPPORT_TIERS[tierId]?.name || tierId : null,
        tickets: 0,
        firstResponse: { met: 0, missed: 0, pending: 0, medianHours: null },
        resolution: { met: 0, missed: 0, pending: 0, medianHours: null },
        compliancePercent: null,
        targetPercent: tierId ? SUPPORT_TIERS[tierId]?.targetPercent ?? null : null,
        passed: null,
        breaches: [],
        _fr: [],
        _res: [],
        _settled: 0,
        _both: 0,
      };
      rows.set(id, r);
    }
    r.tickets += 1;
    const s = slaState(t, now);
    const bucket = (state: TargetState) => (state === 'met' ? 'met' : state === 'missed' || state === 'breached' ? 'missed' : 'pending');
    r.firstResponse[bucket(s.firstResponse)] += 1;
    r.resolution[bucket(s.resolution)] += 1;
    if (t.firstRespondedAt) r._fr.push((new Date(t.firstRespondedAt).getTime() - new Date(t.createdAt).getTime()) / HOUR);
    if (t.status === 'resolved' && t.resolvedAt) r._res.push((new Date(t.resolvedAt).getTime() - new Date(t.createdAt).getTime()) / HOUR);
    if (bucket(s.firstResponse) === 'missed') r.breaches.push({ number: t.number, subject: t.subject, priority: t.priority, target: 'first reply' });
    if (bucket(s.resolution) === 'missed') r.breaches.push({ number: t.number, subject: t.subject, priority: t.priority, target: 'resolution' });
    const settled = bucket(s.firstResponse) !== 'pending' && bucket(s.resolution) !== 'pending';
    if (settled) {
      r._settled += 1;
      if (s.firstResponse === 'met' && s.resolution === 'met') r._both += 1;
    }
  }
  const round = (n: number | null) => (n === null ? null : Math.round(n * 10) / 10);
  const out: SlaReportRow[] = [...rows.values()].map(({ _fr, _res, _settled, _both, ...r }) => {
    r.firstResponse.medianHours = round(median(_fr));
    r.resolution.medianHours = round(median(_res));
    r.compliancePercent = _settled ? Math.round((_both / _settled) * 1000) / 10 : null;
    r.passed = r.compliancePercent === null || r.targetPercent === null ? null : r.compliancePercent >= r.targetPercent;
    return r;
  });
  out.sort((a, b) => (a.passed === b.passed ? b.tickets - a.tickets : a.passed === false ? -1 : 1));
  return { month, generatedAt: now.toISOString(), rows: out };
}

/** The report as CSV (one row per customer). */
export function slaReportCsv(report: Awaited<ReturnType<typeof buildSlaReport>>) {
  const esc = (v: unknown) => {
    const s = v === null || v === undefined ? '' : String(v);
    // Neutralise spreadsheet formulas and quote everything.
    return `"${(/^[=+\-@]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;
  };
  const head = ['Month', 'Customer', 'Customer id', 'Tier', 'Tickets', 'First reply met', 'First reply missed', 'First reply pending', 'Median first reply (h)', 'Resolution met', 'Resolution missed', 'Resolution pending', 'Median resolution (h)', 'Compliance %', 'Target %', 'Passed'];
  const lines = report.rows.map((r) =>
    [report.month, r.organizationName, r.organizationId, r.tier, r.tickets, r.firstResponse.met, r.firstResponse.missed, r.firstResponse.pending, r.firstResponse.medianHours, r.resolution.met, r.resolution.missed, r.resolution.pending, r.resolution.medianHours, r.compliancePercent, r.targetPercent, r.passed === null ? '' : r.passed ? 'yes' : 'no'].map(esc).join(',')
  );
  return [head.map(esc).join(','), ...lines].join('\n') + '\n';
}
