import * as React from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, Button, Card, ErrorState, Field, Input, Loading, PageHeader, Pill, Select, Stat, Table, Td, errorMessage, formatDate, notify, useAuth } from '@voxera/console-ui';
import { CATEGORY, scoreTone, usd } from './vendors';

interface Definition {
  id: string;
  name: string;
  category: string;
  integrated: boolean;
  available: boolean;
  paid: boolean;
  unitCostsUsd: Record<string, number>;
  keyFields: Array<{ field: string; label: string; env: string }>;
  outcomes: Array<{ name: string; label: string; targetPerUsd: number }>;
  docsUrl: string;
}
interface Schedule {
  id: string;
  action: 'on' | 'off';
  at: string;
  note: string;
  createdBy: string;
  requiresApproval: boolean;
  approvedBy: string | null;
  doneAt: string | null;
  outcome: 'applied' | 'not_approved' | null;
}
interface Contract {
  plan: string;
  startDate: string | null;
  renewalDate: string | null;
  noticeDays: number | null;
  priceLockUntil: string | null;
  accountManager: string;
  portalUrl: string;
  currency: string;
}
interface Config {
  enabled: boolean;
  priority: number;
  rollout: { mode: 'all' | 'plans' | 'orgs'; plans: string[]; organizationIds: string[] };
  window: { enabled: boolean; start: string; end: string; timezone: string };
  schedules: Schedule[];
  keysLast4: Record<string, string>;
  monthlyBudgetUsd: number | null;
  hardCap: boolean;
  unitCostsUsd: Record<string, number>;
  contract: Contract | null;
  pendingApproval: { action: 'enable' | 'budget'; value: number | null; requestedByEmail: string; requestedAt: string } | null;
  updatedByEmail: string | null;
}
interface Invoice {
  id: string;
  number: string;
  periodStart: string;
  periodEnd: string;
  amount: number;
  currency: string;
  amountUsd: number;
  dueDate: string;
  status: 'pending' | 'paid' | 'disputed';
  overdue: boolean;
  paidAt: string | null;
  paidByEmail: string | null;
  documentUrl: string;
  notes: string;
  reconciliation: { meteredUsd: number | null; gapPct: number | null; flagged: boolean };
}
interface Usage {
  days: Array<{ day: string; costUsd: number; calls: number; failures: number; units: Record<string, number> }>;
  topOrganizations: Array<{ organizationId: string; costUsd: number; units: Record<string, number> }>;
  month: { costUsd: number; forecastUsd: number; budgetUsd: number | null; budgetUsedPct: number | null; calls: number; failures: number; units: Record<string, number>; outcomes: Record<string, number> };
  unitCostsUsd: Record<string, number>;
}
interface Value {
  current: null | { month: string; reliability: number; quality: number; value: number | null; score: number; successRate: number; avgLatencyMs: number; outcomesPerUsd: number | null; targetPerUsd: number | null; metrics: Usage['month'] };
  outcomes: Definition['outcomes'];
  qualityPenalty: { outcome: string; perUnit: string; label: string } | null;
  history: Array<{ month: string; score: number | null; reliability: number | null; quality: number | null; value: number | null; staffRating: number | null; staffNote: string; ratedByEmail: string | null }>;
  reviewAtRenewal: boolean;
}
interface AuditRow {
  _id: string;
  action: string;
  staffEmail?: string;
  metadata?: Record<string, unknown>;
  createdAt: string;
}

const TABS = ['Control', 'Keys', 'Usage', 'Bills', 'Value', 'History'] as const;
type Tab = (typeof TABS)[number];
const toLocalInput = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
const dateInput = (v: string | null | undefined) => (v ? String(v).slice(0, 10) : '');

function useVendorMutation<T>(vendorId: string, fn: (body: T) => Promise<unknown>, success: string | ((r: any) => string)) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: (r) => {
      notify.success(typeof success === 'function' ? success(r) : success);
      client.invalidateQueries({ queryKey: ['vendor', vendorId] });
      client.invalidateQueries({ queryKey: ['vendors'] });
    },
    onError: (e) => notify.error(errorMessage(e)),
  });
}

function ControlTab({ def, cfg }: { def: Definition; cfg: Config }) {
  const { can, staff } = useAuth();
  const isEngineer = can('engineer');
  const [rollout, setRollout] = React.useState(cfg.rollout);
  const [orgIds, setOrgIds] = React.useState(cfg.rollout.organizationIds.join('\n'));
  const [win, setWin] = React.useState(cfg.window);
  const [priority, setPriority] = React.useState(String(cfg.priority));
  const [sched, setSched] = React.useState({ action: 'on' as 'on' | 'off', at: toLocalInput(new Date(Date.now() + 3_600_000)), note: '' });
  const control = useVendorMutation(def.id, (body: Record<string, unknown>) => api.put<{ needsApproval: boolean }>(`/api/vendors/${def.id}/control`, body), (r) =>
    r?.needsApproval ? 'Sent for approval. Another engineer or finance person has to approve it.' : 'Saved.'
  );
  const approve = useVendorMutation(def.id, () => api.post(`/api/vendors/${def.id}/approve`), 'Approved.');
  const reject = useVendorMutation(def.id, () => api.post(`/api/vendors/${def.id}/reject`), 'Request turned down.');
  const addSchedule = useVendorMutation(def.id, () => api.post(`/api/vendors/${def.id}/schedules`, { ...sched, at: new Date(sched.at).toISOString() }), 'Scheduled.');
  const removeSchedule = useVendorMutation(def.id, (id: string) => api.delete(`/api/vendors/${def.id}/schedules/${id}`), 'Schedule removed.');
  const approveSchedule = useVendorMutation(def.id, (id: string) => api.post(`/api/vendors/${def.id}/schedules/${id}/approve`), 'Schedule approved.');

  if (!def.integrated) {
    return (
      <Card>
        <p className="text-sm text-slate-600">This vendor isn&apos;t called by the app, so there&apos;s nothing to switch. Track its contract on Bills and how useful it is on Value.</p>
      </Card>
    );
  }
  const upcoming = cfg.schedules.filter((s) => !s.doneAt);
  const past = cfg.schedules.filter((s) => s.doneAt).slice(0, 10);
  const pending = cfg.pendingApproval;
  const mine = pending && pending.requestedByEmail === staff?.email;

  return (
    <div className="space-y-4">
      {pending ? (
        <Card title="Waiting for approval">
          <p className="text-sm">
            {pending.requestedByEmail} asked to {pending.action === 'enable' ? 'switch this vendor on' : `raise the monthly budget to ${usd(pending.value)}`} on {formatDate(pending.requestedAt)}.
          </p>
          {can('engineer', 'finance') ? (
            <div className="mt-3 flex gap-2">
              <Button tone="primary" size="sm" disabled={Boolean(mine) || approve.isPending} onClick={() => approve.mutate(undefined)} title={mine ? 'Someone else has to approve your own request' : undefined}>
                Approve
              </Button>
              <Button size="sm" disabled={reject.isPending} onClick={() => reject.mutate(undefined)}>
                Turn down
              </Button>
              {mine ? <span className="self-center text-xs text-slate-500">Someone else has to approve your own request.</span> : null}
            </div>
          ) : null}
        </Card>
      ) : null}

      <Card
        title="On or off"
        actions={<Pill tone={cfg.enabled ? 'green' : 'slate'}>{cfg.enabled ? 'On' : 'Off'}</Pill>}
      >
        {!def.available ? (
          <p className="text-sm text-slate-600">{def.name} isn&apos;t built into Voxera yet. You can still record its contract and bills.</p>
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            {cfg.enabled ? (
              <Button tone="danger" disabled={!isEngineer || control.isPending} onClick={() => control.mutate({ enabled: false })}>
                Switch off now
              </Button>
            ) : (
              <Button tone="primary" disabled={!isEngineer || control.isPending || Boolean(pending)} onClick={() => control.mutate({ enabled: true })}>
                {def.paid ? 'Ask to switch on' : 'Switch on'}
              </Button>
            )}
            <p className="text-xs text-slate-500">
              Switching off is immediate; customers see &ldquo;temporarily unavailable&rdquo;.
              {def.paid ? ' Switching on a paid vendor, now or by schedule, needs a monthly budget and a second person’s approval.' : ''}
            </p>
          </div>
        )}
      </Card>

      {def.available ? (
        <>
          <Card title="Switch at a set time">
            <div className="grid gap-3 md:grid-cols-[120px_220px_1fr_auto] md:items-end">
              <Field label="Action">
                <Select value={sched.action} onChange={(e) => setSched({ ...sched, action: e.target.value as 'on' | 'off' })}>
                  <option value="on">Switch on</option>
                  <option value="off">Switch off</option>
                </Select>
              </Field>
              <Field label="When (your time)">
                <Input type="datetime-local" value={sched.at} onChange={(e) => setSched({ ...sched, at: e.target.value })} />
              </Field>
              <Field label="Note">
                <Input value={sched.note} maxLength={200} placeholder="e.g. contract starts" onChange={(e) => setSched({ ...sched, note: e.target.value })} />
              </Field>
              <Button tone="primary" disabled={!isEngineer || addSchedule.isPending} onClick={() => addSchedule.mutate(undefined)}>
                Schedule
              </Button>
            </div>
            {upcoming.length || past.length ? (
              <ul className="mt-4 space-y-1.5 text-sm">
                {upcoming.map((s) => (
                  <li key={s.id} className="flex items-center gap-2">
                    <Pill tone="indigo">{s.action === 'on' ? 'On' : 'Off'}</Pill>
                    {formatDate(s.at)} {s.note ? `· ${s.note}` : ''} <span className="text-xs text-slate-400">by {s.createdBy}</span>
                    {s.requiresApproval && !s.approvedBy ? (
                      <>
                        <Pill tone="amber">Needs approval</Pill>
                        {can('engineer', 'finance') && s.createdBy !== staff?.email ? (
                          <Button size="sm" onClick={() => approveSchedule.mutate(s.id)}>
                            Approve
                          </Button>
                        ) : null}
                      </>
                    ) : s.approvedBy ? (
                      <span className="text-xs text-emerald-700">approved by {s.approvedBy}</span>
                    ) : null}
                    {isEngineer ? (
                      <Button size="sm" className="ml-auto" onClick={() => removeSchedule.mutate(s.id)}>
                        Remove
                      </Button>
                    ) : null}
                  </li>
                ))}
                {past.map((s) => (
                  <li key={s.id} className="flex items-center gap-2 text-slate-400">
                    <Pill>{s.action === 'on' ? 'On' : 'Off'}</Pill> {s.outcome === 'not_approved' ? 'skipped (not approved)' : 'done'} {formatDate(s.doneAt)} {s.note ? `· ${s.note}` : ''}
                  </li>
                ))}
              </ul>
            ) : null}
          </Card>

          <Card title="Who gets it, when, and in what order">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-3">
                <Field label="Rollout">
                  <Select value={rollout.mode} onChange={(e) => setRollout({ ...rollout, mode: e.target.value as Config['rollout']['mode'] })}>
                    <option value="all">All organizations</option>
                    <option value="plans">Only these plans</option>
                    <option value="orgs">Only these organizations (try it first)</option>
                  </Select>
                </Field>
                {rollout.mode === 'plans' ? (
                  <div className="flex flex-wrap gap-3 text-sm">
                    {['free', 'pro', 'business', 'enterprise'].map((p) => (
                      <label key={p} className="flex items-center gap-1.5">
                        <input
                          type="checkbox"
                          checked={rollout.plans.includes(p)}
                          onChange={(e) => setRollout({ ...rollout, plans: e.target.checked ? [...rollout.plans, p] : rollout.plans.filter((x) => x !== p) })}
                        />
                        {p}
                      </label>
                    ))}
                  </div>
                ) : null}
                {rollout.mode === 'orgs' ? (
                  <Field label="Organization ids, one per line">
                    <textarea className="w-full rounded-xl border border-line p-2 font-mono text-xs" rows={4} value={orgIds} onChange={(e) => setOrgIds(e.target.value)} />
                  </Field>
                ) : null}
                <Field label="Order in its job (lower goes first; the next is the fallback)">
                  <Input type="number" min={0} max={1000} value={priority} onChange={(e) => setPriority(e.target.value)} />
                </Field>
              </div>
              <div className="space-y-3">
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={win.enabled} onChange={(e) => setWin({ ...win, enabled: e.target.checked })} />
                  Only active during a daily window
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <Field label="From">
                    <Input type="time" value={win.start} disabled={!win.enabled} onChange={(e) => setWin({ ...win, start: e.target.value })} />
                  </Field>
                  <Field label="To">
                    <Input type="time" value={win.end} disabled={!win.enabled} onChange={(e) => setWin({ ...win, end: e.target.value })} />
                  </Field>
                </div>
                <Field label="Time zone">
                  <Input value={win.timezone} disabled={!win.enabled} onChange={(e) => setWin({ ...win, timezone: e.target.value })} />
                </Field>
              </div>
            </div>
            <div className="mt-4">
              <Button
                tone="primary"
                disabled={!isEngineer || control.isPending}
                onClick={() =>
                  control.mutate({
                    rollout: { ...rollout, organizationIds: orgIds.split(/\s+/).map((s) => s.trim()).filter(Boolean) },
                    window: win,
                    priority: Number(priority) || 0,
                  })
                }
              >
                Save
              </Button>
            </div>
          </Card>
        </>
      ) : null}
    </div>
  );
}

function KeysTab({ def, cfg }: { def: Definition; cfg: Config }) {
  const { can } = useAuth();
  const [values, setValues] = React.useState<Record<string, string>>({});
  const save = useVendorMutation(def.id, () => api.put(`/api/vendors/${def.id}/keys`, { fields: values }), 'Keys saved.');
  if (!def.keyFields.length) return <Card><p className="text-sm text-slate-600">This vendor has no keys to store here.</p></Card>;
  return (
    <Card title="API keys">
      <p className="mb-4 text-xs text-slate-500">Stored encrypted. Only the last 4 characters are ever shown. Leave a field blank to keep it; enter a single dash (-) to remove it. Environment variables still work when nothing is saved here.</p>
      <div className="space-y-3">
        {def.keyFields.map((f) => (
          <Field key={f.field} label={f.label} hint={cfg.keysLast4[f.field] ? `Saved, ends in …${cfg.keysLast4[f.field]}` : `Not saved here (falls back to ${f.env})`}>
            <Input type="password" autoComplete="off" value={values[f.field] || ''} onChange={(e) => setValues({ ...values, [f.field]: e.target.value })} disabled={!can('engineer')} />
          </Field>
        ))}
      </div>
      <div className="mt-4">
        <Button
          tone="primary"
          disabled={!can('engineer') || save.isPending || !Object.values(values).some((v) => v.trim())}
          onClick={() => save.mutate(undefined, { onSuccess: () => setValues({}) })}
        >
          Save keys
        </Button>
      </div>
    </Card>
  );
}

function UsageTab({ def }: { def: Definition }) {
  const [days, setDays] = React.useState(30);
  const usage = useQuery({ queryKey: ['vendor', def.id, 'usage', days], queryFn: () => api.get<Usage>(`/api/vendors/${def.id}/usage?days=${days}`) });
  if (usage.isLoading) return <Loading />;
  if (usage.isError) return <ErrorState error={usage.error} what="usage" onRetry={() => usage.refetch()} />;
  const u = usage.data!;
  const max = Math.max(0.01, ...u.days.map((d) => d.costUsd));
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Spent this month" value={usd(u.month.costUsd)} />
        <Stat label="Month-end forecast" value={usd(u.month.forecastUsd)} tone={u.month.budgetUsd && u.month.forecastUsd > u.month.budgetUsd ? 'amber' : undefined} />
        <Stat label="Budget used" value={u.month.budgetUsedPct == null ? 'No budget' : `${u.month.budgetUsedPct}%`} tone={u.month.budgetUsedPct && u.month.budgetUsedPct >= 100 ? 'red' : u.month.budgetUsedPct && u.month.budgetUsedPct >= 80 ? 'amber' : undefined} />
        <Stat label="Calls / failed" value={`${u.month.calls.toLocaleString('en-US')} / ${u.month.failures.toLocaleString('en-US')}`} tone={u.month.failures > u.month.calls * 0.05 ? 'red' : undefined} />
      </div>
      <Card
        title="Daily spend"
        actions={
          <Select value={days} onChange={(e) => setDays(Number(e.target.value))}>
            <option value={7}>7 days</option>
            <option value={30}>30 days</option>
            <option value={90}>90 days</option>
          </Select>
        }
      >
        {u.days.length ? (
          <div className="flex h-32 items-end gap-1" role="img" aria-label="Daily spend chart">
            {u.days.map((d) => (
              <div key={d.day} className="flex-1 rounded-t bg-indigo-500/80" style={{ height: `${Math.max(2, (d.costUsd / max) * 100)}%` }} title={`${d.day}: ${usd(d.costUsd)}, ${d.calls} calls, ${d.failures} failed`} />
            ))}
          </div>
        ) : (
          <p className="text-sm text-slate-500">No usage in this period.</p>
        )}
      </Card>
      <div className="grid gap-4 md:grid-cols-2">
        <Card title="This month by unit">
          <Table head={['Unit', 'Used', 'Price each', 'Cost']} empty="No billable units yet.">
            {Object.entries(u.month.units).map(([unit, qty]) => (
              <tr key={unit}>
                <Td>{unit.replace(/_/g, ' ')}</Td>
                <Td className="tabular-nums">{qty.toLocaleString('en-US')}</Td>
                <Td className="tabular-nums">{u.unitCostsUsd[unit] != null ? `$${u.unitCostsUsd[unit]}` : '—'}</Td>
                <Td className="tabular-nums">{usd(qty * (u.unitCostsUsd[unit] || 0))}</Td>
              </tr>
            ))}
          </Table>
        </Card>
        <Card title="Top organizations">
          <Table head={['Organization', 'Cost']} empty="No usage yet.">
            {u.topOrganizations.map((o) => (
              <tr key={o.organizationId}>
                <Td className="font-mono text-xs">{o.organizationId === '_platform' ? 'Platform (not one organization)' : o.organizationId}</Td>
                <Td className="tabular-nums">{usd(o.costUsd)}</Td>
              </tr>
            ))}
          </Table>
        </Card>
      </div>
      {def.paid ? <BudgetCard def={def} /> : null}
    </div>
  );
}

function BudgetCard({ def }: { def: Definition }) {
  const { can } = useAuth();
  const detail = useQuery({ queryKey: ['vendor', def.id], queryFn: () => api.get<{ config: Config }>(`/api/vendors/${def.id}`) });
  const cfg = detail.data?.config;
  const [budget, setBudget] = React.useState('');
  const [hardCap, setHardCap] = React.useState(false);
  React.useEffect(() => {
    if (cfg) {
      setBudget(cfg.monthlyBudgetUsd == null ? '' : String(cfg.monthlyBudgetUsd));
      setHardCap(cfg.hardCap);
    }
  }, [cfg]);
  const save = useVendorMutation(def.id, () => api.put<{ needsApproval: boolean }>(`/api/vendors/${def.id}/budget`, { monthlyBudgetUsd: budget.trim() === '' ? null : Number(budget), hardCap }), (r) =>
    r?.needsApproval ? 'A higher budget needs a second person’s approval. Request sent.' : 'Budget saved.'
  );
  return (
    <Card title="Monthly budget">
      <div className="flex flex-wrap items-end gap-3">
        <Field label="Budget (USD a month)" hint="Alerts go to Slack at 50%, 80% and 100%.">
          <Input type="number" min={0} value={budget} onChange={(e) => setBudget(e.target.value)} disabled={!can('finance')} />
        </Field>
        <label className="flex items-center gap-2 pb-2 text-sm">
          <input type="checkbox" checked={hardCap} onChange={(e) => setHardCap(e.target.checked)} disabled={!can('finance')} />
          Pause the vendor when the budget is used up
        </label>
        <Button tone="primary" disabled={!can('finance') || save.isPending} onClick={() => save.mutate(undefined)}>
          Save budget
        </Button>
      </div>
      {!can('finance') ? <p className="mt-2 text-xs text-slate-500">Only finance can change budgets.</p> : null}
    </Card>
  );
}

interface ReportedUsage {
  month: string;
  fetchedAt: string;
  unit: string;
  used: number | null;
  limit: number | null;
  remaining: number | null;
  ourUnits: number | null;
  gapPercent: number | null;
  flagged: boolean;
  error: string | null;
}

/** The vendor's own usage counter next to ours, so a bill can be checked before it's paid. */
function VendorReported({ vendorId }: { vendorId: string }) {
  const q = useQuery({ queryKey: ['vendor', vendorId, 'reported-usage'], queryFn: () => api.get<ReportedUsage[]>(`/api/vendors/${vendorId}/reported-usage`) });
  const rows = q.data || [];
  if (!rows.length) return null;
  const n = (v: number | null) => (v === null ? '—' : v.toLocaleString('en-US'));
  return (
    <Card title="Usage the vendor reports">
      <p className="mb-3 text-xs text-slate-500">Pulled from the vendor&apos;s API every 6 hours. A gap over 10% against our metering is flagged: check the bill, or our metering, before paying.</p>
      <Table head={['Month', 'Vendor says used', 'Limit', 'Left', 'We metered', 'Gap', 'Pulled']} empty="">
        {rows.map((r) => (
          <tr key={r.month}>
            <Td className="font-medium">{r.month}</Td>
            <Td>{r.error ? <span className="text-xs text-red-700">{r.error}</span> : `${n(r.used)} ${r.unit}`}</Td>
            <Td>{n(r.limit)}</Td>
            <Td>{n(r.remaining)}</Td>
            <Td>{n(r.ourUnits)}</Td>
            <Td>{r.gapPercent === null ? '—' : <Pill tone={r.flagged ? 'red' : 'green'}>{r.gapPercent}%</Pill>}</Td>
            <Td className="text-slate-500">{formatDate(r.fetchedAt)}</Td>
          </tr>
        ))}
      </Table>
    </Card>
  );
}

function BillsTab({ def, cfg }: { def: Definition; cfg: Config }) {
  const { can } = useAuth();
  const isFinance = can('finance');
  const bills = useQuery({ queryKey: ['vendor', def.id, 'invoices'], queryFn: () => api.get<Invoice[]>(`/api/vendors/${def.id}/invoices`) });
  const blank = { number: '', periodStart: '', periodEnd: '', amount: '', currency: cfg.contract?.currency || 'USD', amountUsd: '', dueDate: '', documentUrl: '', notes: '' };
  const [form, setForm] = React.useState(blank);
  const [contract, setContract] = React.useState<Contract>(
    cfg.contract || { plan: '', startDate: null, renewalDate: null, noticeDays: null, priceLockUntil: null, accountManager: '', portalUrl: '', currency: 'USD' }
  );
  const add = useVendorMutation(
    def.id,
    () =>
      api.post(`/api/vendors/${def.id}/invoices`, {
        ...form,
        amount: Number(form.amount),
        amountUsd: Number(form.amountUsd || (form.currency === 'USD' ? form.amount : 0)),
      }),
    'Bill recorded.'
  );
  const update = useVendorMutation(def.id, ({ id, status }: { id: string; status: string }) => api.patch(`/api/vendors/invoices/${id}`, { status }), 'Bill updated.');
  const saveContract = useVendorMutation(def.id, () => api.put(`/api/vendors/${def.id}/contract`, contract), 'Contract saved.');
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value });

  return (
    <div className="space-y-4">
      <VendorReported vendorId={def.id} />
      <Table head={['Bill', 'Period', 'Amount', 'Due', 'Status', 'Against metered', '']} empty="No bills recorded yet.">
        {(bills.data || []).map((b) => (
          <tr key={b.id}>
            <Td className="font-medium">
              {b.documentUrl ? (
                <a href={b.documentUrl} target="_blank" rel="noreferrer" className="text-indigo-600 hover:underline">
                  {b.number}
                </a>
              ) : (
                b.number
              )}
            </Td>
            <Td className="text-xs text-slate-500">
              {dateInput(b.periodStart)} – {dateInput(b.periodEnd)}
            </Td>
            <Td className="tabular-nums">
              {b.currency} {b.amount.toLocaleString('en-US')}
              {b.currency !== 'USD' ? <span className="block text-xs text-slate-400">{usd(b.amountUsd)}</span> : null}
            </Td>
            <Td className={b.overdue ? 'font-semibold text-red-600' : ''}>{dateInput(b.dueDate)}</Td>
            <Td>
              <Pill tone={b.status === 'paid' ? 'green' : b.overdue ? 'red' : b.status === 'disputed' ? 'amber' : 'slate'}>{b.overdue ? 'overdue' : b.status}</Pill>
              {b.paidAt ? <span className="block text-xs text-slate-400">paid {dateInput(b.paidAt)} by {b.paidByEmail}</span> : null}
            </Td>
            <Td>
              {b.reconciliation.meteredUsd == null ? (
                <span className="text-slate-400">—</span>
              ) : (
                <span className={b.reconciliation.flagged ? 'font-semibold text-amber-700' : 'text-slate-600'}>
                  {usd(b.reconciliation.meteredUsd)} metered{b.reconciliation.gapPct != null ? ` (${b.reconciliation.gapPct > 0 ? '+' : ''}${b.reconciliation.gapPct}%)` : ''}
                </span>
              )}
            </Td>
            <Td>
              {isFinance ? (
                <div className="flex gap-1">
                  {b.status !== 'paid' ? (
                    <Button size="sm" onClick={() => update.mutate({ id: b.id, status: 'paid' })}>
                      Mark paid
                    </Button>
                  ) : null}
                  {b.status === 'pending' ? (
                    <Button size="sm" onClick={() => update.mutate({ id: b.id, status: 'disputed' })}>
                      Dispute
                    </Button>
                  ) : null}
                </div>
              ) : null}
            </Td>
          </tr>
        ))}
      </Table>

      {isFinance ? (
        <Card title="Record a bill">
          <div className="grid gap-3 md:grid-cols-3">
            <Field label="Bill number">
              <Input value={form.number} onChange={set('number')} />
            </Field>
            <Field label="Period from">
              <Input type="date" value={form.periodStart} onChange={set('periodStart')} />
            </Field>
            <Field label="Period to">
              <Input type="date" value={form.periodEnd} onChange={set('periodEnd')} />
            </Field>
            <Field label="Amount">
              <Input type="number" min={0} step="0.01" value={form.amount} onChange={set('amount')} />
            </Field>
            <Field label="Currency">
              <Input maxLength={3} value={form.currency} onChange={set('currency')} />
            </Field>
            <Field label="Amount in USD" hint="Leave blank for USD bills.">
              <Input type="number" min={0} step="0.01" value={form.amountUsd} onChange={set('amountUsd')} />
            </Field>
            <Field label="Due date">
              <Input type="date" value={form.dueDate} onChange={set('dueDate')} />
            </Field>
            <Field label="Link to the PDF" hint="Vendor portal or shared drive.">
              <Input type="url" value={form.documentUrl} onChange={set('documentUrl')} />
            </Field>
            <Field label="Notes">
              <Input value={form.notes} onChange={set('notes')} />
            </Field>
          </div>
          <div className="mt-4">
            <Button
              tone="primary"
              disabled={add.isPending || !form.number || !form.periodStart || !form.periodEnd || !form.amount || !form.dueDate}
              onClick={() => add.mutate(undefined, { onSuccess: () => setForm(blank) })}
            >
              Record bill
            </Button>
          </div>
        </Card>
      ) : null}

      <Card title="Contract">
        <div className="grid gap-3 md:grid-cols-3">
          <Field label="Plan">
            <Input value={contract.plan} disabled={!isFinance} onChange={(e) => setContract({ ...contract, plan: e.target.value })} />
          </Field>
          <Field label="Start date">
            <Input type="date" value={dateInput(contract.startDate)} disabled={!isFinance} onChange={(e) => setContract({ ...contract, startDate: e.target.value || null })} />
          </Field>
          <Field label="Renewal date">
            <Input type="date" value={dateInput(contract.renewalDate)} disabled={!isFinance} onChange={(e) => setContract({ ...contract, renewalDate: e.target.value || null })} />
          </Field>
          <Field label="Notice period (days)" hint="Renewals show up 30 days before notice is due.">
            <Input type="number" min={0} value={contract.noticeDays ?? ''} disabled={!isFinance} onChange={(e) => setContract({ ...contract, noticeDays: e.target.value === '' ? null : Number(e.target.value) })} />
          </Field>
          <Field label="Price locked until">
            <Input type="date" value={dateInput(contract.priceLockUntil)} disabled={!isFinance} onChange={(e) => setContract({ ...contract, priceLockUntil: e.target.value || null })} />
          </Field>
          <Field label="Billing currency">
            <Input maxLength={3} value={contract.currency} disabled={!isFinance} onChange={(e) => setContract({ ...contract, currency: e.target.value.toUpperCase() })} />
          </Field>
          <Field label="Account manager">
            <Input value={contract.accountManager} disabled={!isFinance} onChange={(e) => setContract({ ...contract, accountManager: e.target.value })} />
          </Field>
          <Field label="Billing portal">
            <Input type="url" value={contract.portalUrl} disabled={!isFinance} onChange={(e) => setContract({ ...contract, portalUrl: e.target.value })} />
          </Field>
        </div>
        {isFinance ? (
          <div className="mt-4">
            <Button tone="primary" disabled={saveContract.isPending} onClick={() => saveContract.mutate(undefined)}>
              Save contract
            </Button>
          </div>
        ) : null}
      </Card>
    </div>
  );
}

function ValueTab({ def }: { def: Definition }) {
  const { can } = useAuth();
  const value = useQuery({ queryKey: ['vendor', def.id, 'value'], queryFn: () => api.get<Value>(`/api/vendors/${def.id}/value`) });
  const month = new Date().toISOString().slice(0, 7);
  const [rating, setRating] = React.useState('4');
  const [note, setNote] = React.useState('');
  const rate = useVendorMutation(def.id, () => api.put(`/api/vendors/${def.id}/rating`, { month, rating: Number(rating), note }), 'Rating saved.');
  if (value.isLoading) return <Loading />;
  if (value.isError) return <ErrorState error={value.error} what="value" onRetry={() => value.refetch()} />;
  const v = value.data!;
  const c = v.current;
  return (
    <div className="space-y-4">
      {v.reviewAtRenewal ? (
        <Card>
          <p className="text-sm font-semibold text-red-700">Scored under 50 for the last two months. Review this vendor before it renews.</p>
        </Card>
      ) : null}
      {c ? (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Stat label={`Value score (${c.month})`} value={c.score} tone={c.score < 50 ? 'red' : c.score < 70 ? 'amber' : undefined} />
            <Stat label="Reliability (30%)" value={`${c.reliability} · ${c.successRate}% ok · ${c.avgLatencyMs} ms`} />
            <Stat label={`Output quality (30%)`} value={v.qualityPenalty ? `${c.quality}` : `${c.quality} (no quality signal)`} />
            <Stat label="Results per dollar (40%)" value={c.value == null ? 'Not scored (free or no spend)' : `${c.value} · ${c.outcomesPerUsd ?? 0}/$ vs ${c.targetPerUsd}/$ target`} />
          </div>
          <Card title="What it produced this month">
            <Table head={['Outcome', 'Count']} empty="No outcomes recorded yet.">
              {[...v.outcomes.map((o) => ({ name: o.name, label: o.label })), ...(v.qualityPenalty ? [{ name: v.qualityPenalty.outcome, label: v.qualityPenalty.label }] : [])].map((o) => (
                <tr key={o.name}>
                  <Td>{o.label}</Td>
                  <Td className="tabular-nums">{(c.metrics.outcomes?.[o.name] || 0).toLocaleString('en-US')}</Td>
                </tr>
              ))}
            </Table>
          </Card>
        </>
      ) : (
        <Card>
          <p className="text-sm text-slate-600">
            {def.integrated ? 'No activity this month yet, so there is nothing to score.' : 'This vendor isn’t called by the app. Use the team rating below to record how it is doing.'}
          </p>
        </Card>
      )}
      <Card title="Month by month">
        <Table head={['Month', 'Score', 'Reliability', 'Quality', 'Value', 'Team rating', 'Note']} empty="No history yet.">
          {v.history.map((h) => (
            <tr key={h.month}>
              <Td>{h.month}</Td>
              <Td>{h.score == null ? '—' : <Pill tone={scoreTone(h.score)}>{h.score}</Pill>}</Td>
              <Td>{h.reliability ?? '—'}</Td>
              <Td>{h.quality ?? '—'}</Td>
              <Td>{h.value ?? '—'}</Td>
              <Td>{h.staffRating ? `${h.staffRating}/5` : '—'}</Td>
              <Td className="max-w-xs text-xs text-slate-500">
                {h.staffNote}
                {h.ratedByEmail ? <span className="block text-slate-400">{h.ratedByEmail}</span> : null}
              </Td>
            </tr>
          ))}
        </Table>
      </Card>
      {can('engineer', 'finance') ? (
        <Card title={`Team rating for ${month}`}>
          <div className="grid gap-3 md:grid-cols-[140px_1fr_auto] md:items-end">
            <Field label="Rating">
              <Select value={rating} onChange={(e) => setRating(e.target.value)}>
                {[5, 4, 3, 2, 1].map((n) => (
                  <option key={n} value={n}>
                    {n} – {['', 'Poor', 'Weak', 'OK', 'Good', 'Great'][n]}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Note">
              <Input value={note} maxLength={2000} placeholder="What worked, what didn't" onChange={(e) => setNote(e.target.value)} />
            </Field>
            <Button tone="primary" disabled={rate.isPending} onClick={() => rate.mutate(undefined)}>
              Save rating
            </Button>
          </div>
        </Card>
      ) : null}
    </div>
  );
}

function HistoryTab({ def }: { def: Definition }) {
  const history = useQuery({ queryKey: ['vendor', def.id, 'history'], queryFn: () => api.get<AuditRow[]>(`/api/vendors/${def.id}/history`) });
  if (history.isLoading) return <Loading />;
  if (history.isError) return <ErrorState error={history.error} what="history" onRetry={() => history.refetch()} />;
  return (
    <Table head={['When', 'Who', 'What', 'Details']} empty="No changes yet.">
      {(history.data || []).map((h) => (
        <tr key={h._id}>
          <Td className="whitespace-nowrap text-xs">{formatDate(h.createdAt)}</Td>
          <Td className="text-xs">{h.staffEmail || '—'}</Td>
          <Td>{h.action.replace(/^vendor\./, '').replace(/[._]/g, ' ')}</Td>
          <Td className="max-w-md truncate font-mono text-xs text-slate-500">{h.metadata ? JSON.stringify(h.metadata) : ''}</Td>
        </tr>
      ))}
    </Table>
  );
}

export function VendorDetailPage() {
  const { vendorId = '' } = useParams();
  const [tab, setTab] = React.useState<Tab>('Control');
  const detail = useQuery({ queryKey: ['vendor', vendorId], queryFn: () => api.get<{ definition: Definition; config: Config }>(`/api/vendors/${vendorId}`) });
  if (detail.isLoading) return <Loading />;
  if (detail.isError) return <ErrorState error={detail.error} what="this vendor" onRetry={() => detail.refetch()} />;
  const { definition: def, config: cfg } = detail.data!;
  return (
    <div className="space-y-5">
      <Link to="/vendors" className="text-sm text-slate-500 hover:text-ink">
        ← Vendors
      </Link>
      <PageHeader
        title={def.name}
        description={`${CATEGORY[def.category] || def.category}${def.paid ? ' · paid' : ' · free'}${def.docsUrl ? '' : ''}${cfg.updatedByEmail ? ` · last changed by ${cfg.updatedByEmail}` : ''}`}
        actions={
          def.docsUrl ? (
            <a href={def.docsUrl} target="_blank" rel="noreferrer" className="text-sm text-indigo-600 hover:underline">
              Vendor docs ↗
            </a>
          ) : undefined
        }
      />
      <div className="flex gap-1 border-b border-line" role="tablist">
        {TABS.map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={`-mb-px border-b-2 px-3 py-2 text-sm font-medium ${tab === t ? 'border-indigo-600 text-ink' : 'border-transparent text-slate-500 hover:text-ink'}`}
          >
            {t}
          </button>
        ))}
      </div>
      {tab === 'Control' ? <ControlTab key={JSON.stringify(cfg.rollout) + cfg.priority} def={def} cfg={cfg} /> : null}
      {tab === 'Keys' ? <KeysTab def={def} cfg={cfg} /> : null}
      {tab === 'Usage' ? <UsageTab def={def} /> : null}
      {tab === 'Bills' ? <BillsTab def={def} cfg={cfg} /> : null}
      {tab === 'Value' ? <ValueTab def={def} /> : null}
      {tab === 'History' ? <HistoryTab def={def} /> : null}
    </div>
  );
}
