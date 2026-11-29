import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router-dom';
import { api, Button, Card, ErrorState, Field, Input, Loading, PageHeader, Pill, Select, Table, Td, errorMessage, formatDate, notify, qs, useAuth } from '@voxera/console-ui';
import { STATUS_TONE, type Overview } from '../types';

interface Ticket {
  _id: string;
  number: number;
  subject: string;
  description?: string;
  organizationId?: string;
  organizationName?: string | null;
  contactEmail?: string;
  status: 'open' | 'pending' | 'resolved';
  priority: 'low' | 'normal' | 'high' | 'urgent';
  assigneeStaffId?: string;
  assigneeEmail?: string;
  entries?: Array<{ at: string; staffEmail?: string; kind: string; body: string }>;
  createdByEmail: string;
  updatedAt: string;
  createdAt: string;
  supportTier?: string;
  firstResponseDueAt?: string;
  resolutionDueAt?: string;
  firstRespondedAt?: string;
  sla?: { firstResponse: SlaTarget; resolution: SlaTarget; nextDueAt: string | null; worst: SlaTarget };
}

type SlaTarget = 'met' | 'missed' | 'breached' | 'at_risk' | 'on_track' | 'none';

const TIER_LABEL: Record<string, string> = { premium: 'Premium', priority: 'Priority', standard: 'Standard', community: 'Community' };
const SLA_TONE: Record<SlaTarget, 'red' | 'amber' | 'green' | 'slate'> = { breached: 'red', missed: 'red', at_risk: 'amber', on_track: 'slate', met: 'green', none: 'slate' };
const SLA_WORD: Record<SlaTarget, string> = { breached: 'Missed', missed: 'Missed', at_risk: 'Due soon', on_track: 'On track', met: 'Met', none: '—' };

/** "in 3h 20m" / "2h 5m ago". */
function relative(iso: string, now = Date.now()) {
  const ms = new Date(iso).getTime() - now;
  const mins = Math.round(Math.abs(ms) / 60_000);
  const text = mins >= 1440 ? `${Math.floor(mins / 1440)}d ${Math.floor((mins % 1440) / 60)}h` : mins >= 60 ? `${Math.floor(mins / 60)}h ${mins % 60}m` : `${mins}m`;
  return ms >= 0 ? `in ${text}` : `${text} ago`;
}

/** Re-renders every 30 seconds so SLA clocks count down. */
function useNow() {
  const [now, setNow] = React.useState(Date.now());
  React.useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);
  return now;
}

function SlaClock({ t, now }: { t: Ticket; now: number }) {
  if (!t.sla || t.status === 'resolved' || !t.sla.nextDueAt) return <span className="text-slate-400">{t.sla ? SLA_WORD[t.sla.resolution] : '—'}</span>;
  const what = t.firstRespondedAt ? 'Resolve' : 'Reply';
  return (
    <span className="whitespace-nowrap">
      <Pill tone={SLA_TONE[t.sla.worst]}>{SLA_WORD[t.sla.worst]}</Pill>{' '}
      <span className="text-xs text-slate-500">{what} {relative(t.sla.nextDueAt, now)}</span>
    </span>
  );
}

const PRIORITY_TONE = { low: 'slate', normal: 'slate', high: 'amber', urgent: 'red' } as const;

function useStaff() {
  return useQuery({ queryKey: ['overview'], queryFn: () => api.get<Overview>('/api/overview'), select: (o) => o.staff });
}

function NewTicket({ organizationId, onDone }: { organizationId?: string; onDone: (id?: string) => void }) {
  const client = useQueryClient();
  const [form, setForm] = React.useState({ subject: '', description: '', contactEmail: '', priority: '' });
  const create = useMutation({
    mutationFn: () =>
      api.post<Ticket>('/api/tickets', { ...form, priority: form.priority || undefined, organizationId: organizationId || undefined, contactEmail: form.contactEmail || undefined }),
    onSuccess: (t) => {
      notify.success(`Ticket #${t.number} created`);
      client.invalidateQueries({ queryKey: ['tickets'] });
      client.invalidateQueries({ queryKey: ['customer'] });
      client.invalidateQueries({ queryKey: ['overview'] });
      onDone(t._id);
    },
    onError: (e) => notify.error(errorMessage(e)),
  });
  return (
    <Card title={organizationId ? 'New ticket for this customer' : 'New ticket'} actions={<Button size="sm" onClick={() => onDone()}>Cancel</Button>}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); create.mutate(); }}>
        <Field label="Subject"><Input required maxLength={200} value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} /></Field>
        {!organizationId && (
          <Field label="Contact email" hint="Needed when the ticket isn't linked to a customer.">
            <Input type="email" value={form.contactEmail} onChange={(e) => setForm({ ...form, contactEmail: e.target.value })} />
          </Field>
        )}
        <Field label="Priority" hint="Automatic starts at the customer's support tier default (Enterprise: high).">
          <Select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
            <option value="">Automatic</option>
            {['low', 'normal', 'high', 'urgent'].map((p) => <option key={p}>{p}</option>)}
          </Select>
        </Field>
        <Field label="Details">
          <textarea className="h-28 w-full rounded-xl border border-line p-3 text-sm" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </Field>
        <Button tone="primary" type="submit" disabled={create.isPending}>Create ticket</Button>
      </form>
    </Card>
  );
}

function TicketPanel({ id, onClose }: { id: string; onClose: () => void }) {
  const { can } = useAuth();
  const client = useQueryClient();
  const staff = useStaff();
  const q = useQuery({ queryKey: ['ticket', id], queryFn: () => api.get<Ticket>(`/api/tickets/${id}`) });
  const [comment, setComment] = React.useState('');
  const [reply, setReply] = React.useState(false);
  const now = useNow();
  const refresh = () => {
    client.invalidateQueries({ queryKey: ['ticket', id] });
    client.invalidateQueries({ queryKey: ['tickets'] });
  };
  const update = useMutation({ mutationFn: (body: Record<string, unknown>) => api.patch(`/api/tickets/${id}`, body), onSuccess: refresh, onError: (e) => notify.error(errorMessage(e)) });
  const addComment = useMutation({
    mutationFn: () => api.post(`/api/tickets/${id}/comments`, { body: comment, reply }),
    onSuccess: () => {
      setComment('');
      setReply(false);
      refresh();
    },
    onError: (e) => notify.error(errorMessage(e)),
  });

  if (q.isLoading) return <Card><Loading /></Card>;
  if (q.isError) return <ErrorState error={q.error} what="this ticket" onRetry={() => q.refetch()} />;
  const t = q.data!;
  const editable = can('support');
  return (
    <Card title={`#${t.number} · ${t.subject}`} actions={<Button size="sm" onClick={onClose}>Close</Button>}>
      <div className="space-y-4 text-sm">
        <p className="text-slate-500">
          {t.organizationId ? <Link className="text-indigo-700 underline" to={`/customers/${t.organizationId}`}>{t.organizationName || 'Customer'}</Link> : t.contactEmail}
          {' · '}opened by {t.createdByEmail} {formatDate(t.createdAt)}
        </p>
        {t.description && <p className="whitespace-pre-wrap rounded-xl bg-slate-50 p-3">{t.description}</p>}
        {t.sla && t.supportTier ? (
          <div className="grid grid-cols-2 gap-2 rounded-xl border border-line p-3">
            <p className="col-span-2 text-xs font-semibold uppercase tracking-wide text-slate-500">{TIER_LABEL[t.supportTier] || t.supportTier} support</p>
            <div>
              <p className="text-xs text-slate-500">First reply</p>
              <p><Pill tone={SLA_TONE[t.sla.firstResponse]}>{SLA_WORD[t.sla.firstResponse]}</Pill>{' '}
                <span className="text-xs text-slate-500">{t.firstRespondedAt ? `sent ${formatDate(t.firstRespondedAt)}` : t.firstResponseDueAt ? `due ${relative(t.firstResponseDueAt, now)}` : ''}</span></p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Resolution</p>
              <p><Pill tone={SLA_TONE[t.sla.resolution]}>{SLA_WORD[t.sla.resolution]}</Pill>{' '}
                <span className="text-xs text-slate-500">{t.status === 'resolved' ? '' : t.resolutionDueAt ? `due ${relative(t.resolutionDueAt, now)}` : ''}</span></p>
            </div>
          </div>
        ) : null}
        <div className="grid grid-cols-3 gap-2">
          <Field label="Status">
            <Select disabled={!editable} value={t.status} onChange={(e) => update.mutate({ status: e.target.value })}>
              {['open', 'pending', 'resolved'].map((s) => <option key={s}>{s}</option>)}
            </Select>
          </Field>
          <Field label="Priority">
            <Select disabled={!editable} value={t.priority} onChange={(e) => update.mutate({ priority: e.target.value })}>
              {['low', 'normal', 'high', 'urgent'].map((s) => <option key={s}>{s}</option>)}
            </Select>
          </Field>
          <Field label="Assignee">
            <Select disabled={!editable} value={t.assigneeStaffId || ''} onChange={(e) => update.mutate({ assigneeStaffId: e.target.value || null })}>
              <option value="">Unassigned</option>
              {(staff.data || []).filter((s) => s.roles.some((r) => ['support', 'superadmin'].includes(r))).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </Select>
          </Field>
        </div>
        <ol className="space-y-2 border-l border-line pl-4">
          {(t.entries || []).map((e, i) => (
            <li key={i} className={e.kind === 'comment' || e.kind === 'reply' ? '' : e.kind === 'sla' ? 'text-xs text-red-700' : 'text-xs text-slate-500'}>
              <p className="text-xs text-slate-400">{e.kind === 'reply' ? 'Replied to customer · ' : ''}{e.staffEmail || 'SLA check'} · {formatDate(e.at)}</p>
              <p className="whitespace-pre-wrap">{e.body}</p>
            </li>
          ))}
          {(t.entries || []).length === 0 && <li className="text-slate-500">No activity yet.</li>}
        </ol>
        <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); if (comment.trim()) addComment.mutate(); }}>
          <textarea className="h-20 w-full rounded-xl border border-line p-3" placeholder={reply ? 'What you told the customer' : 'Internal comment'} value={comment} onChange={(e) => setComment(e.target.value)} />
          <div className="flex items-center justify-between gap-2">
            {editable ? (
              <label className="flex items-center gap-1.5 text-xs text-slate-600">
                <input type="checkbox" checked={reply} onChange={(e) => setReply(e.target.checked)} /> I replied to the customer (stops the first-reply clock)
              </label>
            ) : <span />}
            <Button size="sm" tone="primary" type="submit" disabled={addComment.isPending || !comment.trim()}>{reply ? 'Log reply' : 'Add comment'}</Button>
          </div>
        </form>
      </div>
    </Card>
  );
}

export function TicketsPage() {
  const { can } = useAuth();
  const [params, setParams] = useSearchParams();
  const status = params.get('status') || '';
  const mine = params.get('mine') === 'true';
  const open = params.get('open');
  const newFor = params.get('new');
  const sort = params.get('sort') || 'queue';
  const breached = params.get('sla') === 'breached';
  const now = useNow();
  const update = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    Object.entries(patch).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    setParams(next);
  };
  const list = useQuery({
    queryKey: ['tickets', status, mine, sort, breached],
    queryFn: () => api.getPage<Ticket>(`/api/tickets${qs({ status, mine: mine ? 'true' : undefined, sort, sla: breached ? 'breached' : undefined, limit: 100 })}`),
    refetchInterval: 60_000,
  });

  return (
    <>
      <PageHeader
        title="Support tickets"
        description="Customer issues being worked by the support team."
        actions={
          <>
            <Select value={status} onChange={(e) => update({ status: e.target.value })}>
              <option value="">All statuses</option>
              {['open', 'pending', 'resolved'].map((s) => <option key={s}>{s}</option>)}
            </Select>
            <Select value={sort} onChange={(e) => update({ sort: e.target.value })}>
              <option value="queue">Most urgent first</option>
              <option value="recent">Recently updated</option>
            </Select>
            <label className="flex items-center gap-1.5 text-sm"><input type="checkbox" checked={breached} onChange={(e) => update({ sla: e.target.checked ? 'breached' : null })} /> Missed SLA</label>
            <label className="flex items-center gap-1.5 text-sm"><input type="checkbox" checked={mine} onChange={(e) => update({ mine: e.target.checked ? 'true' : null })} /> Assigned to me</label>
            <Link to="/sla-report" className="text-sm text-indigo-700 underline">SLA report</Link>
            {can('support') && <Button tone="primary" onClick={() => update({ new: 'blank', open: null })}>New ticket</Button>}
          </>
        }
      />
      <div className={open || newFor ? 'grid gap-6 xl:grid-cols-[1fr_440px]' : ''}>
        {list.isLoading ? (
          <Loading />
        ) : list.isError ? (
          <ErrorState error={list.error} what="tickets" onRetry={() => list.refetch()} />
        ) : (
          <Table head={['#', 'Subject', 'Customer', 'Tier', 'Priority', 'Status', 'SLA', 'Assignee', 'Updated']} empty="No tickets here.">
            {list.data!.data.map((t) => (
              <tr key={t._id} className={`cursor-pointer hover:bg-slate-50 ${open === t._id ? 'bg-indigo-50' : ''}`} onClick={() => update({ open: t._id, new: null })}>
                <Td>{t.number}</Td>
                <Td className="font-medium">{t.subject}</Td>
                <Td className="text-slate-600">{t.organizationName || t.contactEmail || '—'}</Td>
                <Td className="text-slate-600">{t.supportTier ? TIER_LABEL[t.supportTier] || t.supportTier : '—'}</Td>
                <Td><Pill tone={PRIORITY_TONE[t.priority]}>{t.priority}</Pill></Td>
                <Td><Pill tone={STATUS_TONE[t.status] || 'slate'}>{t.status}</Pill></Td>
                <Td><SlaClock t={t} now={now} /></Td>
                <Td className="text-slate-500">{t.assigneeEmail || 'Unassigned'}</Td>
                <Td className="whitespace-nowrap text-slate-500">{formatDate(t.updatedAt)}</Td>
              </tr>
            ))}
          </Table>
        )}
        {newFor && <NewTicket organizationId={newFor === 'blank' ? undefined : newFor} onDone={(id) => update({ new: null, open: id || null })} />}
        {open && !newFor && <TicketPanel id={open} onClose={() => update({ open: null })} />}
      </div>
    </>
  );
}
