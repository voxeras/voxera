import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, Button, Card, ErrorState, Field, Input, Loading, PageHeader, Pill, Select, Table, Td, errorMessage, formatDate, notify, qs } from '@voxera/console-ui';

const STAGES = ['new', 'contacted', 'demo', 'proposal', 'won', 'lost'] as const;
type Stage = (typeof STAGES)[number];

interface Lead {
  _id: string;
  name: string;
  email: string;
  company?: string;
  countryCode?: string;
  source?: string;
  stage: Stage;
  planInterest?: string;
  valueMonthly?: number;
  currency?: string;
  ownerEmail?: string;
  nextStep?: string;
  nextStepAt?: string;
  notes?: string;
  lostReason?: string;
  updatedAt: string;
}

const STAGE_TONE: Record<Stage, 'slate' | 'indigo' | 'amber' | 'green' | 'red'> = { new: 'slate', contacted: 'indigo', demo: 'indigo', proposal: 'amber', won: 'green', lost: 'red' };
const empty = { name: '', email: '', company: '', countryCode: '', source: '', planInterest: '', valueMonthly: '', nextStep: '', nextStepAt: '', notes: '', stage: 'new' as Stage, lostReason: '' };

function LeadForm({ lead, onDone }: { lead: Lead | null; onDone: () => void }) {
  const client = useQueryClient();
  const [f, setF] = React.useState(() =>
    lead
      ? { ...empty, ...Object.fromEntries(Object.entries(lead).map(([k, v]) => [k, v == null ? '' : String(v)])), nextStepAt: lead.nextStepAt?.slice(0, 10) || '', stage: lead.stage }
      : empty
  );
  const save = useMutation({
    mutationFn: () => {
      const body = {
        name: f.name,
        email: f.email,
        stage: f.stage,
        ...Object.fromEntries((['company', 'source', 'planInterest', 'nextStep', 'notes', 'lostReason'] as const).filter((k) => f[k]).map((k) => [k, f[k]])),
        ...(f.countryCode ? { countryCode: f.countryCode.toUpperCase() } : {}),
        ...(f.valueMonthly ? { valueMonthly: Number(f.valueMonthly) } : {}),
        ...(f.nextStepAt ? { nextStepAt: f.nextStepAt } : {}),
      };
      return lead ? api.patch(`/api/leads/${lead._id}`, body) : api.post('/api/leads', body);
    },
    onSuccess: () => {
      notify.success(lead ? 'Lead updated' : 'Lead added');
      client.invalidateQueries({ queryKey: ['leads'] });
      onDone();
    },
    onError: (e) => notify.error(errorMessage(e)),
  });
  const del = useMutation({
    mutationFn: () => api.delete(`/api/leads/${lead!._id}`),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ['leads'] });
      onDone();
    },
    onError: (e) => notify.error(errorMessage(e)),
  });
  const input = (key: keyof typeof empty, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <Field label={label}><Input {...props} value={f[key]} onChange={(e) => setF({ ...f, [key]: e.target.value })} /></Field>
  );
  return (
    <Card title={lead ? lead.name : 'New lead'} actions={<Button size="sm" onClick={onDone}>Close</Button>}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        {input('name', 'Name', { required: true })}
        {input('email', 'Email', { required: true, type: 'email' })}
        {input('company', 'Company')}
        <div className="grid grid-cols-2 gap-3">
          {input('countryCode', 'Country (2 letters)', { maxLength: 2 })}
          {input('source', 'Source', { placeholder: 'website, referral…' })}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Stage">
            <Select className="w-full" value={f.stage} onChange={(e) => setF({ ...f, stage: e.target.value as Stage })}>
              {STAGES.map((s) => <option key={s}>{s}</option>)}
            </Select>
          </Field>
          {input('valueMonthly', 'Value / month (USD)', { type: 'number', min: 0 })}
        </div>
        {f.stage === 'lost' && input('lostReason', 'Why we lost it')}
        {input('planInterest', 'Plan of interest')}
        <div className="grid grid-cols-2 gap-3">
          {input('nextStep', 'Next step')}
          {input('nextStepAt', 'By', { type: 'date' })}
        </div>
        <Field label="Notes"><textarea className="h-24 w-full rounded-xl border border-line p-3 text-sm" value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></Field>
        <div className="flex justify-between">
          <Button tone="primary" type="submit" disabled={save.isPending}>{lead ? 'Save' : 'Add lead'}</Button>
          {lead && <Button tone="danger" onClick={() => window.confirm(`Delete ${lead.name}? This can't be undone.`) && del.mutate()}>Delete</Button>}
        </div>
      </form>
    </Card>
  );
}

export function LeadsPage() {
  const [stage, setStage] = React.useState<Stage | ''>('');
  const [search, setSearch] = React.useState('');
  const [query, setQuery] = React.useState('');
  const [editing, setEditing] = React.useState<Lead | 'new' | null>(null);
  const list = useQuery({ queryKey: ['leads', stage, query], queryFn: () => api.getPage<Lead>(`/api/leads${qs({ stage, q: query, limit: 100 })}`) });
  const byStage = (list.data?.meta.byStage || []) as Array<{ _id: Stage; count: number; value: number }>;

  return (
    <>
      <PageHeader title="Leads" description="Sales pipeline. Value is the expected monthly revenue." actions={<Button tone="primary" onClick={() => setEditing('new')}>Add lead</Button>} />
      <div className="mb-4 flex flex-wrap gap-2">
        {(['', ...STAGES] as const).map((s) => {
          const row = byStage.find((b) => b._id === s);
          return (
            <button
              key={s || 'all'}
              type="button"
              onClick={() => setStage(s)}
              className={`rounded-full px-3 py-1 text-sm font-semibold ${stage === s ? 'bg-slate-900 text-white' : 'bg-white text-slate-600 ring-1 ring-line'}`}
            >
              {s || 'All'} {s && <span className="opacity-60">{row?.count || 0}</span>}
            </button>
          );
        })}
        <form className="ml-auto flex gap-2" onSubmit={(e) => { e.preventDefault(); setQuery(search.trim()); }}>
          <Input placeholder="Search name, email, company" value={search} onChange={(e) => setSearch(e.target.value)} />
        </form>
      </div>
      <div className={editing ? 'grid gap-6 xl:grid-cols-[1fr_420px]' : ''}>
        {list.isLoading ? (
          <Loading />
        ) : list.isError ? (
          <ErrorState error={list.error} what="leads" onRetry={() => list.refetch()} />
        ) : (
          <Table head={['Lead', 'Stage', 'Value / mo', 'Owner', 'Next step', 'Updated']} empty="No leads yet. Add your first one.">
            {list.data!.data.map((l) => (
              <tr key={l._id} className="cursor-pointer hover:bg-slate-50" onClick={() => setEditing(l)}>
                <Td>
                  <p className="font-medium">{l.name}</p>
                  <p className="text-xs text-slate-500">{[l.company, l.email].filter(Boolean).join(' · ')}</p>
                </Td>
                <Td><Pill tone={STAGE_TONE[l.stage]}>{l.stage}</Pill></Td>
                <Td>{l.valueMonthly ? `$${l.valueMonthly.toLocaleString()}` : '—'}</Td>
                <Td className="text-slate-500">{l.ownerEmail || '—'}</Td>
                <Td className="text-slate-600">{l.nextStep ? `${l.nextStep}${l.nextStepAt ? ` · ${formatDate(l.nextStepAt).split(',')[0]}` : ''}` : '—'}</Td>
                <Td className="whitespace-nowrap text-slate-500">{formatDate(l.updatedAt)}</Td>
              </tr>
            ))}
          </Table>
        )}
        {editing && <LeadForm key={editing === 'new' ? 'new' : editing._id} lead={editing === 'new' ? null : editing} onDone={() => setEditing(null)} />}
      </div>
    </>
  );
}
