import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { api, Button, Card, ErrorState, Field, Input, Loading, PageHeader, Pill, Table, Td, errorMessage, formatDate, notify, useAuth } from '@voxera/console-ui';
import { STATUS_TONE } from '../types';

interface Note { _id: string; body: string; pinned: boolean; authorEmail: string; authorStaffId: string; createdAt: string }
interface Customer {
  id: string;
  name: string;
  slug: string;
  website?: string;
  billingEmail?: string;
  plan: string;
  status: string;
  trialEndsAt?: string;
  usage?: Record<string, number>;
  limitOverrides: Record<string, number> | null;
  createdAt: string;
  owner: { email: string; name: string } | null;
  members: Array<{ userId: string; email: string | null; role: string; status: string }>;
  subscriptions: Array<{ id: string; planName: string; provider: string; status: string; currency: string; priceMonthly: number; currentPeriodEnd: string; cancelAtPeriodEnd: boolean }>;
  notes: Note[];
  tickets: Array<{ _id: string; number: number; subject: string; status: string; priority: string; assigneeEmail?: string; updatedAt: string }>;
  lead: { name: string; stage: string; ownerEmail?: string } | null;
}

const LIMITS = [
  ['workspaces', 'Workspaces'],
  ['socialAccounts', 'Social accounts'],
  ['members', 'Members'],
  ['aiCredits', 'AI credits / month'],
  ['storageMb', 'Storage (MB)'],
] as const;

function LimitsCard({ customer }: { customer: Customer }) {
  const client = useQueryClient();
  const [values, setValues] = React.useState<Record<string, string>>(() =>
    Object.fromEntries(LIMITS.map(([k]) => [k, customer.limitOverrides?.[k] ? String(customer.limitOverrides[k]) : '']))
  );
  const save = useMutation({
    mutationFn: () => api.put(`/api/customers/${customer.id}/limits`, Object.fromEntries(LIMITS.map(([k]) => [k, values[k] ? Number(values[k]) : null]))),
    onSuccess: () => {
      notify.success('Limits saved. They apply on the customer’s next request.');
      client.invalidateQueries({ queryKey: ['customer', customer.id] });
    },
    onError: (e) => notify.error(errorMessage(e)),
  });
  return (
    <Card title="Enterprise limits">
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <p className="text-xs text-slate-500">Leave blank to use the plan default. Only Enterprise customers can have custom limits.</p>
        {LIMITS.map(([key, label]) => (
          <Field key={key} label={label}>
            <Input type="number" min={1} value={values[key]} onChange={(e) => setValues({ ...values, [key]: e.target.value })} />
          </Field>
        ))}
        <Button tone="primary" type="submit" disabled={save.isPending}>Save limits</Button>
      </form>
    </Card>
  );
}

export function CustomerDetailPage() {
  const { id = '' } = useParams();
  const { staff, can } = useAuth();
  const client = useQueryClient();
  const q = useQuery({ queryKey: ['customer', id], queryFn: () => api.get<Customer>(`/api/customers/${id}`) });
  const [note, setNote] = React.useState('');

  const refresh = () => client.invalidateQueries({ queryKey: ['customer', id] });
  const addNote = useMutation({
    mutationFn: () => api.post(`/api/customers/${id}/notes`, { body: note }),
    onSuccess: () => {
      setNote('');
      refresh();
    },
    onError: (e) => notify.error(errorMessage(e)),
  });
  const pin = useMutation({ mutationFn: (n: Note) => api.patch(`/api/customers/${id}/notes/${n._id}`, { pinned: !n.pinned }), onSuccess: refresh, onError: (e) => notify.error(errorMessage(e)) });
  const remove = useMutation({ mutationFn: (n: Note) => api.delete(`/api/customers/${id}/notes/${n._id}`), onSuccess: refresh, onError: (e) => notify.error(errorMessage(e)) });

  if (q.isLoading) return <Loading />;
  if (q.isError) return <ErrorState error={q.error} what="this customer" onRetry={() => q.refetch()} />;
  const c = q.data!;

  return (
    <>
      <Link to="/customers" className="text-sm text-slate-500 hover:text-ink">← Customers</Link>
      <PageHeader
        title={c.name}
        description={`${c.slug} · joined ${formatDate(c.createdAt)}`}
        actions={<><Pill tone="indigo">{c.plan}</Pill><Pill tone={STATUS_TONE[c.status] || 'slate'}>{c.status.replace('_', ' ')}</Pill></>}
      />
      <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          <Card title="Account">
            <dl className="grid grid-cols-2 gap-4 text-sm md:grid-cols-3">
              <div><dt className="text-xs text-slate-500">Owner</dt><dd>{c.owner ? `${c.owner.name || ''} ${c.owner.email}` : '—'}</dd></div>
              <div><dt className="text-xs text-slate-500">Billing email</dt><dd>{c.billingEmail || '—'}</dd></div>
              <div><dt className="text-xs text-slate-500">Website</dt><dd>{c.website || '—'}</dd></div>
              <div><dt className="text-xs text-slate-500">Trial ends</dt><dd>{formatDate(c.trialEndsAt)}</dd></div>
              {c.usage && (['workspaces', 'members', 'socialAccounts', 'aiCreditsUsed'] as const).map((k) => (
                <div key={k}><dt className="text-xs text-slate-500">{k.replace(/([A-Z])/g, ' $1').toLowerCase()}</dt><dd>{c.usage![k] ?? 0}</dd></div>
              ))}
              {c.lead && <div><dt className="text-xs text-slate-500">Sales lead</dt><dd>{c.lead.name} · {c.lead.stage}</dd></div>}
            </dl>
          </Card>

          <div>
            <h2 className="mb-2 text-sm font-semibold">Subscriptions</h2>
            <Table head={['Plan', 'Gateway', 'Status', 'Price / month', 'Renews']} empty="No paid subscription.">
              {c.subscriptions.map((s) => (
                <tr key={s.id}>
                  <Td>{s.planName}</Td>
                  <Td className="capitalize">{s.provider}</Td>
                  <Td><Pill tone={STATUS_TONE[s.status] || 'slate'}>{s.status}</Pill>{s.cancelAtPeriodEnd && <span className="ml-2 text-xs text-amber-700">cancels at period end</span>}</Td>
                  <Td>{s.priceMonthly.toLocaleString(undefined, { style: 'currency', currency: s.currency || 'USD' })}</Td>
                  <Td className="text-slate-500">{formatDate(s.currentPeriodEnd)}</Td>
                </tr>
              ))}
            </Table>
          </div>

          <div>
            <h2 className="mb-2 text-sm font-semibold">Members</h2>
            <Table head={['Email', 'Role', 'Status']}>
              {c.members.map((m) => (
                <tr key={m.userId}><Td>{m.email || m.userId}</Td><Td className="capitalize">{m.role}</Td><Td className="capitalize">{m.status}</Td></tr>
              ))}
            </Table>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-sm font-semibold">Support tickets</h2>
              <Link to={`/tickets?new=${c.id}`} className="text-xs font-semibold text-indigo-700">New ticket</Link>
            </div>
            <Table head={['#', 'Subject', 'Status', 'Assignee', 'Updated']} empty="No tickets for this customer.">
              {c.tickets.map((t) => (
                <tr key={t._id}>
                  <Td>{t.number}</Td>
                  <Td><Link to={`/tickets?open=${t._id}`} className="text-indigo-700 hover:underline">{t.subject}</Link></Td>
                  <Td><Pill tone={STATUS_TONE[t.status] || 'slate'}>{t.status}</Pill></Td>
                  <Td className="text-slate-500">{t.assigneeEmail || 'Unassigned'}</Td>
                  <Td className="text-slate-500">{formatDate(t.updatedAt)}</Td>
                </tr>
              ))}
            </Table>
          </div>
        </div>

        <div className="space-y-6">
          <Card title="Internal notes">
            <form className="mb-4 space-y-2" onSubmit={(e) => { e.preventDefault(); if (note.trim()) addNote.mutate(); }}>
              <textarea
                className="h-24 w-full rounded-xl border border-line p-3 text-sm outline-none focus:border-indigo-400"
                placeholder="Only staff can see notes."
                value={note}
                maxLength={5000}
                onChange={(e) => setNote(e.target.value)}
              />
              <Button tone="primary" size="sm" type="submit" disabled={addNote.isPending || !note.trim()}>Add note</Button>
            </form>
            <ul className="space-y-3">
              {c.notes.map((n) => (
                <li key={n._id} className={`rounded-xl border p-3 text-sm ${n.pinned ? 'border-amber-200 bg-amber-50' : 'border-line'}`}>
                  <p className="whitespace-pre-wrap">{n.body}</p>
                  <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
                    <span>{n.authorEmail} · {formatDate(n.createdAt)}</span>
                    <span className="flex gap-2">
                      <button type="button" className="font-semibold hover:text-ink" onClick={() => pin.mutate(n)}>{n.pinned ? 'Unpin' : 'Pin'}</button>
                      {(n.authorStaffId === staff?.id || can('superadmin')) && (
                        <button type="button" className="font-semibold text-red-600" onClick={() => window.confirm('Delete this note?') && remove.mutate(n)}>Delete</button>
                      )}
                    </span>
                  </div>
                </li>
              ))}
              {c.notes.length === 0 && <li className="text-sm text-slate-500">No notes yet.</li>}
            </ul>
          </Card>
          {can('finance') && c.plan.toLowerCase().startsWith('enterprise') && <LimitsCard customer={c} />}
        </div>
      </div>
    </>
  );
}
