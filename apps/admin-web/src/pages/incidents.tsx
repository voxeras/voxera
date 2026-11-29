import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, Button, Card, ErrorState, Field, Input, Loading, PageHeader, Pill, Select, errorMessage, formatDate, notify } from '@voxera/console-ui';

const COMPONENTS = [
  ['api', 'API'],
  ['web', 'Web app'],
  ['publishing', 'Publishing'],
  ['inbox', 'Inbox'],
  ['database', 'Database'],
  ['queue', 'Background jobs'],
] as const;
const STATUSES = ['investigating', 'identified', 'monitoring', 'resolved'] as const;
const IMPACT_TONE = { minor: 'amber', major: 'red', critical: 'red' } as const;

interface Incident {
  _id: string;
  title: string;
  impact: 'minor' | 'major' | 'critical';
  status: (typeof STATUSES)[number];
  components: string[];
  updates: Array<{ status: string; body: string; at: string; byEmail: string }>;
  startedAt: string;
  resolvedAt: string | null;
}

function IncidentCard({ incident }: { incident: Incident }) {
  const client = useQueryClient();
  const [status, setStatus] = React.useState<string>(incident.status === 'resolved' ? 'resolved' : incident.status);
  const [message, setMessage] = React.useState('');
  const post = useMutation({
    mutationFn: () => api.post(`/api/incidents/${incident._id}/updates`, { status, message }),
    onSuccess: () => {
      setMessage('');
      notify.success('Update posted to the status page.');
      client.invalidateQueries({ queryKey: ['incidents'] });
    },
    onError: (e) => notify.error(errorMessage(e)),
  });
  const open = incident.status !== 'resolved';
  return (
    <Card
      title={incident.title}
      actions={
        <div className="flex gap-1.5">
          <Pill tone={IMPACT_TONE[incident.impact]}>{incident.impact}</Pill>
          <Pill tone={open ? 'amber' : 'green'}>{incident.status}</Pill>
        </div>
      }
    >
      <p className="text-xs text-slate-500">
        Started {formatDate(incident.startedAt)}
        {incident.resolvedAt ? ` · resolved ${formatDate(incident.resolvedAt)}` : ''} · {incident.components.join(', ')}
      </p>
      <ol className="mt-3 space-y-2 border-l border-line pl-4 text-sm">
        {[...incident.updates].reverse().map((u, i) => (
          <li key={i}>
            <p className="text-xs text-slate-500">
              <span className="font-semibold capitalize text-ink">{u.status}</span> · {formatDate(u.at)} · {u.byEmail}
            </p>
            <p>{u.body}</p>
          </li>
        ))}
      </ol>
      {open && (
        <form
          className="mt-4 space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            post.mutate();
          }}
        >
          <div className="flex gap-2">
            <Select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="New status">
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </Select>
            <Input value={message} onChange={(e) => setMessage(e.target.value)} placeholder="What changed? Customers will read this." required minLength={3} />
          </div>
          <Button size="sm" tone="primary" type="submit" disabled={post.isPending}>
            Post update
          </Button>
        </form>
      )}
    </Card>
  );
}

export function IncidentsPage() {
  const client = useQueryClient();
  const list = useQuery({ queryKey: ['incidents'], queryFn: () => api.get<Incident[]>('/api/incidents') });
  const [form, setForm] = React.useState({ title: '', impact: 'minor', components: [] as string[], message: '' });
  const create = useMutation({
    mutationFn: () => api.post('/api/incidents', form),
    onSuccess: () => {
      notify.success('Incident published on the status page.');
      setForm({ title: '', impact: 'minor', components: [], message: '' });
      client.invalidateQueries({ queryKey: ['incidents'] });
    },
    onError: (e) => notify.error(errorMessage(e)),
  });

  return (
    <>
      <PageHeader title="Incidents" description="Everything here is public on the status page. Write for customers: what's affected, and what we're doing." />
      <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
        <div className="space-y-4">
          {list.isLoading ? (
            <Loading />
          ) : list.isError ? (
            <ErrorState error={list.error} what="incidents" onRetry={() => list.refetch()} />
          ) : list.data!.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-line p-8 text-center text-sm text-slate-500">No incidents. Long may it last.</p>
          ) : (
            list.data!.map((i) => <IncidentCard key={i._id} incident={i} />)
          )}
        </div>
        <Card title="Declare an incident">
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              create.mutate();
            }}
          >
            <Field label="Title">
              <Input required minLength={3} maxLength={160} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Delayed Instagram publishing" />
            </Field>
            <Field label="Impact">
              <Select className="w-full" value={form.impact} onChange={(e) => setForm({ ...form, impact: e.target.value })}>
                <option value="minor">Minor: some customers, workaround exists</option>
                <option value="major">Major: a core feature is down</option>
                <option value="critical">Critical: Voxera is unusable</option>
              </Select>
            </Field>
            <fieldset className="space-y-1">
              <legend className="text-xs font-semibold text-slate-600">Affected</legend>
              {COMPONENTS.map(([id, label]) => (
                <label key={id} className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={form.components.includes(id)}
                    onChange={(e) => setForm({ ...form, components: e.target.checked ? [...form.components, id] : form.components.filter((c) => c !== id) })}
                  />
                  {label}
                </label>
              ))}
            </fieldset>
            <Field label="First update">
              <textarea
                className="h-24 w-full rounded-xl border border-line p-3 text-sm"
                required
                minLength={3}
                value={form.message}
                onChange={(e) => setForm({ ...form, message: e.target.value })}
                placeholder="We're investigating reports of…"
              />
            </Field>
            <Button tone="primary" type="submit" className="w-full" disabled={create.isPending || form.components.length === 0}>
              Publish incident
            </Button>
          </form>
        </Card>
      </div>
    </>
  );
}
