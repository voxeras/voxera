import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, Button, Card, ErrorState, Field, Input, Loading, PageHeader, Pill, Select, Table, Td, errorMessage, formatDate, notify, useAuth } from '@voxera/console-ui';

interface Flag { _id: string; key: string; name: string; description?: string; enabled: boolean; scope: string; scopeId?: string; rolloutPercentage: number; updatedAt: string }

export function FlagsPage() {
  const { can } = useAuth();
  const editable = can('superadmin');
  const client = useQueryClient();
  const list = useQuery({ queryKey: ['flags'], queryFn: () => api.get<Flag[]>('/api/config/flags') });
  const [form, setForm] = React.useState({ key: '', name: '', description: '', scope: 'global', scopeId: '', rolloutPercentage: '100' });
  const refresh = () => client.invalidateQueries({ queryKey: ['flags'] });

  const update = useMutation({ mutationFn: ({ id, body }: { id: string; body: Partial<Flag> }) => api.patch(`/api/config/flags/${id}`, body), onSuccess: refresh, onError: (e) => notify.error(errorMessage(e)) });
  const remove = useMutation({ mutationFn: (id: string) => api.delete(`/api/config/flags/${id}`), onSuccess: refresh, onError: (e) => notify.error(errorMessage(e)) });
  const create = useMutation({
    mutationFn: () =>
      api.post('/api/config/flags', { ...form, scopeId: form.scopeId || undefined, description: form.description || undefined, rolloutPercentage: Number(form.rolloutPercentage), enabled: false }),
    onSuccess: () => {
      notify.success('Flag created. It starts switched off.');
      setForm({ key: '', name: '', description: '', scope: 'global', scopeId: '', rolloutPercentage: '100' });
      refresh();
    },
    onError: (e) => notify.error(errorMessage(e)),
  });

  return (
    <>
      <PageHeader title="Feature flags" description={editable ? 'Turn features on for everyone, one customer, or a percentage. Changes apply immediately.' : 'Only superadmins can change flags.'} />
      <div className={editable ? 'grid gap-6 xl:grid-cols-[1fr_360px]' : ''}>
        {list.isLoading ? (
          <Loading />
        ) : list.isError ? (
          <ErrorState error={list.error} what="feature flags" onRetry={() => list.refetch()} />
        ) : (
          <Table head={['Flag', 'Scope', 'Rollout', 'State', 'Updated', '']} empty="No feature flags yet.">
            {list.data!.map((f) => (
              <tr key={f._id}>
                <Td>
                  <p className="font-medium">{f.name}</p>
                  <p className="font-mono text-xs text-slate-500">{f.key}</p>
                  {f.description && <p className="text-xs text-slate-500">{f.description}</p>}
                </Td>
                <Td className="text-slate-600">{f.scope}{f.scopeId ? <span className="block font-mono text-xs">{f.scopeId}</span> : null}</Td>
                <Td>{f.rolloutPercentage}%</Td>
                <Td>{f.enabled ? <Pill tone="green">On</Pill> : <Pill>Off</Pill>}</Td>
                <Td className="whitespace-nowrap text-slate-500">{formatDate(f.updatedAt)}</Td>
                <Td className="whitespace-nowrap">
                  {editable && (
                    <div className="flex gap-1.5">
                      <Button
                        size="sm"
                        tone={f.enabled ? 'secondary' : 'primary'}
                        onClick={() => window.confirm(`Turn ${f.enabled ? 'off' : 'on'} '${f.key}' (${f.scope})?`) && update.mutate({ id: f._id, body: { enabled: !f.enabled } })}
                      >
                        {f.enabled ? 'Turn off' : 'Turn on'}
                      </Button>
                      <Button size="sm" tone="danger" onClick={() => window.confirm(`Delete '${f.key}'? Code checking it will see it as off.`) && remove.mutate(f._id)}>Delete</Button>
                    </div>
                  )}
                </Td>
              </tr>
            ))}
          </Table>
        )}
        {editable && (
          <Card title="New flag">
            <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); create.mutate(); }}>
              <Field label="Key" hint="Lowercase, e.g. inbox.ai-replies"><Input required value={form.key} onChange={(e) => setForm({ ...form, key: e.target.value })} /></Field>
              <Field label="Name"><Input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
              <Field label="Description"><Input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
              <Field label="Scope">
                <Select className="w-full" value={form.scope} onChange={(e) => setForm({ ...form, scope: e.target.value })}>
                  {['global', 'organization', 'workspace', 'user'].map((s) => <option key={s}>{s}</option>)}
                </Select>
              </Field>
              {form.scope !== 'global' && <Field label={`${form.scope} id`}><Input required value={form.scopeId} onChange={(e) => setForm({ ...form, scopeId: e.target.value })} /></Field>}
              <Field label="Rollout %"><Input type="number" min={0} max={100} value={form.rolloutPercentage} onChange={(e) => setForm({ ...form, rolloutPercentage: e.target.value })} /></Field>
              <Button tone="primary" type="submit" disabled={create.isPending}>Create flag</Button>
            </form>
          </Card>
        )}
      </div>
    </>
  );
}
