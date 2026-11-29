import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, notify, Button, Card, ErrorState, Field, Input, Loading, PageHeader, Pill, Table, Td, errorMessage, formatDate, useAuth, type StaffRole } from '@voxera/console-ui';

interface StaffRow { id: string; email: string; name: string; roles: StaffRole[]; totpEnabled: boolean; status: 'active' | 'disabled'; lastLoginAt?: string }

interface AccessReview {
  generatedAt: string;
  summary: { accounts: number; active: number; superadmins: number; withoutTwoFactor: number; dormant: number };
  rows: Array<Record<string, string>>;
}

const csvCell = (v: string) => (/[",\n]/.test(v) || /^[=+\-@]/.test(v) ? `"${(/^[=+\-@]/.test(v) ? `'${v}` : v).replace(/"/g, '""')}"` : v);

/** Quarterly access review for SOC 2: download as CSV and file it with the evidence. */
function AccessReviewCard() {
  const [busy, setBusy] = React.useState(false);
  const [summary, setSummary] = React.useState<AccessReview['summary'] | null>(null);
  const download = async () => {
    setBusy(true);
    try {
      const review = await api.get<AccessReview>('/api/staff/access-review');
      setSummary(review.summary);
      const head = ['email', 'name', 'roles', 'status', 'twoFactor', 'lastLoginAt', 'createdAt', 'flags'];
      const csv = [head.join(','), ...review.rows.map((r) => head.map((h) => csvCell(String(r[h] ?? ''))).join(','))].join('\n') + '\n';
      const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `staff-access-review-${review.generatedAt.slice(0, 10)}.csv`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
      notify.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card title="Access review">
      <p className="text-xs text-slate-500">Every quarter: download, check each person still needs their roles, fix anything flagged, and file the CSV with the SOC 2 evidence.</p>
      {summary ? (
        <p className="mt-2 text-xs">
          {summary.active} active · {summary.superadmins} superadmin · <span className={summary.withoutTwoFactor ? 'font-semibold text-red-600' : ''}>{summary.withoutTwoFactor} without 2FA</span> ·{' '}
          <span className={summary.dormant ? 'font-semibold text-amber-700' : ''}>{summary.dormant} dormant</span>
        </p>
      ) : null}
      <div className="mt-3">
        <Button size="sm" disabled={busy} onClick={() => void download()}>
          Download access review (CSV)
        </Button>
      </div>
    </Card>
  );
}

const ROLES: Array<{ role: StaffRole; help: string }> = [
  { role: 'superadmin', help: 'Everything, including staff' },
  { role: 'engineer', help: 'Admin console' },
  { role: 'support', help: 'Ops CRM, notes and tickets' },
  { role: 'sales', help: 'Ops CRM and leads' },
  { role: 'finance', help: 'Ops plans and subscriptions; admin Vendors (budgets, bills)' },
];

export function StaffPage() {
  const { staff: me } = useAuth();
  const client = useQueryClient();
  const list = useQuery({ queryKey: ['staff'], queryFn: () => api.get<StaffRow[]>('/api/staff') });
  const [form, setForm] = React.useState({ name: '', email: '', password: '', roles: ['support'] as StaffRole[] });
  const [error, setError] = React.useState<string | null>(null);

  const refresh = () => client.invalidateQueries({ queryKey: ['staff'] });
  const create = useMutation({
    mutationFn: () => api.post('/api/staff', form),
    onSuccess: () => {
      setForm({ name: '', email: '', password: '', roles: ['support'] });
      setError(null);
      refresh();
    },
    onError: (e) => setError(errorMessage(e)),
  });
  const update = useMutation({ mutationFn: ({ id, body }: { id: string; body: Partial<StaffRow> }) => api.patch(`/api/staff/${id}`, body), onSuccess: refresh, onError: (e) => notify.error(errorMessage(e)) });
  const reset2fa = useMutation({ mutationFn: (id: string) => api.post(`/api/staff/${id}/reset-2fa`), onSuccess: refresh, onError: (e) => notify.error(errorMessage(e)) });

  const toggleRole = (role: StaffRole) =>
    setForm((f) => ({ ...f, roles: f.roles.includes(role) ? f.roles.filter((r) => r !== role) : [...f.roles, role] }));

  return (
    <>
      <PageHeader title="Staff" description="Who can sign in to the admin and ops consoles. Changing roles or disabling someone signs them out everywhere." />
      <div className="mb-6 max-w-xl">
        <AccessReviewCard />
      </div>
      <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
        <div>
          {list.isLoading ? (
            <Loading />
          ) : list.isError ? (
            <ErrorState error={list.error} what="staff" onRetry={() => list.refetch()} />
          ) : (
            <Table head={['Name', 'Roles', '2FA', 'Last sign-in', 'Status', '']}>
              {list.data!.map((s) => (
                <tr key={s.id}>
                  <Td>
                    <p className="font-medium">{s.name}</p>
                    <p className="text-xs text-slate-500">{s.email}</p>
                  </Td>
                  <Td>
                    <div className="flex flex-wrap gap-1">{s.roles.map((r) => <Pill key={r} tone="indigo">{r}</Pill>)}</div>
                  </Td>
                  <Td>{s.totpEnabled ? <Pill tone="green">On</Pill> : <Pill tone="amber">Not set up</Pill>}</Td>
                  <Td className="text-slate-500">{formatDate(s.lastLoginAt)}</Td>
                  <Td>{s.status === 'active' ? <Pill tone="green">Active</Pill> : <Pill>Disabled</Pill>}</Td>
                  <Td className="whitespace-nowrap">
                    {s.id !== me?.id && (
                      <div className="flex gap-1.5">
                        <Button size="sm" onClick={() => window.confirm(`Reset 2FA for ${s.email}? They'll set it up again at next sign-in.`) && reset2fa.mutate(s.id)}>
                          Reset 2FA
                        </Button>
                        <Button
                          size="sm"
                          tone={s.status === 'active' ? 'danger' : 'secondary'}
                          onClick={() => update.mutate({ id: s.id, body: { status: s.status === 'active' ? 'disabled' : 'active' } })}
                        >
                          {s.status === 'active' ? 'Disable' : 'Enable'}
                        </Button>
                      </div>
                    )}
                  </Td>
                </tr>
              ))}
            </Table>
          )}
        </div>
        <Card title="Add staff member">
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              create.mutate();
            }}
          >
            <Field label="Name"><Input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
            <Field label="Work email"><Input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
            <Field label="Temporary password" hint="At least 12 characters. Share it privately; they'll add 2FA at first sign-in.">
              <Input type="password" minLength={12} required autoComplete="new-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
            </Field>
            <fieldset className="space-y-2">
              <legend className="text-xs font-semibold text-slate-600">Roles</legend>
              {ROLES.map(({ role, help }) => (
                <label key={role} className="flex items-start gap-2 text-sm">
                  <input type="checkbox" className="mt-1" checked={form.roles.includes(role)} onChange={() => toggleRole(role)} />
                  <span>
                    <span className="font-medium">{role}</span> <span className="text-slate-500">· {help}</span>
                  </span>
                </label>
              ))}
            </fieldset>
            {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
            <Button tone="primary" type="submit" disabled={create.isPending || form.roles.length === 0} className="w-full">
              Add staff member
            </Button>
          </form>
        </Card>
      </div>
    </>
  );
}
