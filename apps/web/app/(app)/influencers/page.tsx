'use client';

import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@voxera/ui';
import { COLLAB_STATUSES, INFLUENCER_STAGES, influencersApi, type Collaboration, type Influencer } from '../../../lib/api/influencers';
import { confirmAction, notify } from '../../../lib/feedback/notify';
import { QueryErrorState } from '../../../components/feedback/query-error-state';
import { useHasPermission } from '../../../lib/permissions/use-permission';

const errorText = (err: unknown) => (err instanceof Error && err.message ? err.message : 'Something went wrong. Please try again.');
const field = 'w-full rounded-lg border border-line bg-white px-2.5 py-1.5 text-sm dark:bg-slate-900';
const label = (s: string) => s.replace(/_/g, ' ');
const money = (n: number | null | undefined, currency = 'USD') =>
  n === null || n === undefined ? '—' : n.toLocaleString(undefined, { style: 'currency', currency, maximumFractionDigits: 0 });
const STAGE_TONE: Record<string, string> = {
  prospect: 'bg-slate-100 text-slate-700',
  contacted: 'bg-indigo-50 text-indigo-700',
  negotiating: 'bg-amber-50 text-amber-800',
  active: 'bg-emerald-50 text-emerald-700',
  past: 'bg-slate-100 text-slate-500',
  declined: 'bg-red-50 text-red-700',
};

function Pill({ value }: { value: string }) {
  return <span className={`rounded-full px-2 py-0.5 text-xs font-semibold capitalize ${STAGE_TONE[value] || 'bg-slate-100 text-slate-700'}`}>{label(value)}</span>;
}

function CreatorForm({ initial, onDone }: { initial?: Influencer; onDone: () => void }) {
  const client = useQueryClient();
  const [f, setF] = React.useState({
    name: initial?.name || '',
    email: initial?.email || '',
    country: initial?.country || '',
    provider: initial?.handles[0]?.provider || 'instagram',
    handle: initial?.handles[0]?.handle || '',
    followers: initial?.handles[0]?.followers ? String(initial.handles[0].followers) : '',
    niches: (initial?.niches || []).join(', '),
    stage: initial?.stage || 'prospect',
    notes: initial?.notes || '',
  });
  const save = useMutation({
    mutationFn: () => {
      const body = {
        name: f.name,
        email: f.email,
        country: f.country,
        handles: f.handle.trim() ? [{ provider: f.provider, handle: f.handle.trim(), ...(f.followers ? { followers: Number(f.followers) } : {}) }] : [],
        niches: f.niches.split(',').map((n) => n.trim()).filter(Boolean),
        stage: f.stage,
        notes: f.notes || undefined,
      } as Partial<Influencer>;
      return initial ? influencersApi.update(initial._id, body) : influencersApi.create(body);
    },
    onSuccess: () => {
      notify.success(initial ? 'Creator updated.' : 'Creator added.');
      client.invalidateQueries({ queryKey: ['influencers'] });
      onDone();
    },
    onError: (err) => notify.error(errorText(err)),
  });
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate();
      }}
    >
      <input className={field} required placeholder="Name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} aria-label="Name" />
      <div className="grid grid-cols-3 gap-2">
        <select className={field} value={f.provider} onChange={(e) => setF({ ...f, provider: e.target.value })} aria-label="Network">
          {['instagram', 'tiktok', 'youtube', 'x', 'linkedin', 'facebook', 'threads', 'pinterest'].map((p) => (
            <option key={p}>{p}</option>
          ))}
        </select>
        <input className={field} placeholder="@handle" value={f.handle} onChange={(e) => setF({ ...f, handle: e.target.value })} aria-label="Handle" />
        <input className={field} type="number" min={0} placeholder="Followers" value={f.followers} onChange={(e) => setF({ ...f, followers: e.target.value })} aria-label="Followers" />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <input className={field} type="email" placeholder="Email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} aria-label="Email" />
        <input className={field} maxLength={2} placeholder="Country (IN)" value={f.country} onChange={(e) => setF({ ...f, country: e.target.value })} aria-label="Country" />
      </div>
      <input className={field} placeholder="Niches, comma separated (fashion, food)" value={f.niches} onChange={(e) => setF({ ...f, niches: e.target.value })} aria-label="Niches" />
      <select className={field} value={f.stage} onChange={(e) => setF({ ...f, stage: e.target.value as Influencer['stage'] })} aria-label="Stage">
        {INFLUENCER_STAGES.map((s) => (
          <option key={s} value={s}>
            {label(s)}
          </option>
        ))}
      </select>
      <textarea className={field} rows={3} placeholder="Notes" value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} aria-label="Notes" />
      <div className="flex gap-2">
        <Button type="submit" size="sm" isLoading={save.isPending}>
          {initial ? 'Save' : 'Add creator'}
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

function CollaborationForm({ influencer, onDone }: { influencer: Influencer; onDone: () => void }) {
  const client = useQueryClient();
  const [f, setF] = React.useState({ title: '', campaignName: '', deliverables: '', guidelines: '', dueDate: '', fee: '', currency: influencer.rate?.currency || 'USD', destinationUrl: 'https://', promoCode: '' });
  const save = useMutation({
    mutationFn: () =>
      influencersApi.createCollaboration(influencer._id, {
        title: f.title,
        campaignName: f.campaignName,
        deliverables: f.deliverables,
        guidelines: f.guidelines || undefined,
        dueDate: f.dueDate || undefined,
        fee: f.fee ? { amount: Number(f.fee), currency: f.currency } : undefined,
        destinationUrl: f.destinationUrl,
        promoCode: f.promoCode || undefined,
      }),
    onSuccess: () => {
      notify.success('Collaboration created with its tracked link.');
      client.invalidateQueries({ queryKey: ['influencers'] });
      onDone();
    },
    onError: (err) => notify.error(errorText(err)),
  });
  return (
    <form
      className="space-y-2 rounded-xl border border-line p-4"
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate();
      }}
    >
      <p className="text-sm font-semibold">New collaboration</p>
      <input className={field} required minLength={2} placeholder="Title (e.g. Summer reel)" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} aria-label="Title" />
      <input className={field} required minLength={2} placeholder="Campaign name (groups results)" value={f.campaignName} onChange={(e) => setF({ ...f, campaignName: e.target.value })} aria-label="Campaign" />
      <textarea className={field} rows={2} required minLength={2} placeholder="Deliverables (1 reel + 3 stories)" value={f.deliverables} onChange={(e) => setF({ ...f, deliverables: e.target.value })} aria-label="Deliverables" />
      <textarea className={field} rows={3} placeholder="Brief and guidelines (key messages, do’s and don’ts, disclosure #ad)" value={f.guidelines} onChange={(e) => setF({ ...f, guidelines: e.target.value })} aria-label="Guidelines" />
      <div className="grid grid-cols-3 gap-2">
        <input className={field} type="date" value={f.dueDate} onChange={(e) => setF({ ...f, dueDate: e.target.value })} aria-label="Due date" />
        <input className={field} type="number" min={0} placeholder="Fee" value={f.fee} onChange={(e) => setF({ ...f, fee: e.target.value })} aria-label="Fee" />
        <input className={field} maxLength={3} value={f.currency} onChange={(e) => setF({ ...f, currency: e.target.value.toUpperCase() })} aria-label="Currency" />
      </div>
      <input className={field} type="url" required placeholder="Where should the link go?" value={f.destinationUrl} onChange={(e) => setF({ ...f, destinationUrl: e.target.value })} aria-label="Destination link" />
      <input className={field} placeholder="Promo code (optional)" value={f.promoCode} onChange={(e) => setF({ ...f, promoCode: e.target.value })} aria-label="Promo code" />
      <p className="text-xs text-slate-500">We create a short tracked link for this creator. Clicks count here, and GA4 adds visits, conversions and revenue if it’s connected.</p>
      <div className="flex gap-2">
        <Button type="submit" size="sm" isLoading={save.isPending}>
          Create
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

function CollaborationRow({ c, canEdit }: { c: Collaboration; canEdit: boolean }) {
  const client = useQueryClient();
  const update = useMutation({
    mutationFn: (body: Record<string, unknown>) => influencersApi.updateCollaboration(c._id, body),
    onSuccess: () => client.invalidateQueries({ queryKey: ['influencers'] }),
    onError: (err) => notify.error(errorText(err)),
  });
  const r = c.results;
  return (
    <li className="space-y-2 rounded-xl border border-line p-3 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-medium">{c.title}</p>
          <p className="text-xs text-slate-500">
            {c.campaignSlug} · {c.brief.deliverables}
            {c.brief.dueDate ? ` · due ${new Date(c.brief.dueDate).toLocaleDateString()}` : ''}
          </p>
        </div>
        <select className="rounded-lg border border-line bg-white px-2 py-1 text-xs capitalize dark:bg-slate-900" value={c.status} disabled={!canEdit} onChange={(e) => update.mutate({ status: e.target.value })} aria-label="Status">
          {COLLAB_STATUSES.map((s) => (
            <option key={s} value={s}>
              {label(s)}
            </option>
          ))}
        </select>
      </div>
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <code className="rounded bg-slate-100 px-1.5 py-0.5 dark:bg-slate-800">{c.trackedUrl}</code>
        <button
          type="button"
          className="font-semibold text-indigo-600"
          onClick={() => navigator.clipboard.writeText(c.trackedUrl).then(() => notify.success('Tracked link copied.'))}
        >
          Copy
        </button>
        {c.promoCode && <span className="rounded bg-emerald-50 px-1.5 py-0.5 font-mono text-emerald-700">{c.promoCode}</span>}
      </div>
      <dl className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-5">
        <div><dt className="text-slate-500">Fee</dt><dd className="font-semibold">{money(c.fee?.amount, c.fee?.currency)}</dd></div>
        <div><dt className="text-slate-500">Clicks</dt><dd className="font-semibold">{r?.clicks ?? 0}</dd></div>
        <div><dt className="text-slate-500">Visits (GA4)</dt><dd className="font-semibold">{r?.sessions ?? '—'}</dd></div>
        <div><dt className="text-slate-500">Conversions</dt><dd className="font-semibold">{r?.conversions ?? '—'}</dd></div>
        <div><dt className="text-slate-500">Revenue</dt><dd className="font-semibold">{money(r?.revenue)}</dd></div>
      </dl>
      {c.promoCode && canEdit && (
        <label className="flex items-center gap-2 text-xs">
          Promo redemptions
          <input
            type="number"
            min={0}
            className="w-24 rounded-lg border border-line bg-white px-2 py-1 dark:bg-slate-900"
            defaultValue={c.promoRedemptions ?? ''}
            onBlur={(e) => e.target.value !== '' && Number(e.target.value) !== c.promoRedemptions && update.mutate({ promoRedemptions: Number(e.target.value) })}
            aria-label="Promo redemptions"
          />
        </label>
      )}
    </li>
  );
}

function CreatorDetail({ influencer, canEdit, onClose }: { influencer: Influencer; canEdit: boolean; onClose: () => void }) {
  const client = useQueryClient();
  const [editing, setEditing] = React.useState(false);
  const [adding, setAdding] = React.useState(false);
  const collabs = useQuery({ queryKey: ['influencers', influencer._id, 'collabs'], queryFn: () => influencersApi.collaborations(influencer._id) });
  const remove = useMutation({
    mutationFn: () => influencersApi.remove(influencer._id),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ['influencers'] });
      onClose();
    },
    onError: (err) => notify.error(errorText(err)),
  });
  return (
    <aside className="space-y-4 rounded-2xl border border-line bg-card p-5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold">{influencer.name}</h2>
          <p className="text-sm text-slate-500">
            {influencer.handles.map((h) => `${h.handle} on ${h.provider}${h.followers ? ` · ${h.followers.toLocaleString()} followers` : ''}`).join(' · ') || 'No handle yet'}
          </p>
        </div>
        <button type="button" className="text-slate-400 hover:text-ink" onClick={onClose} aria-label="Close">
          ✕
        </button>
      </div>
      {editing ? (
        <CreatorForm initial={influencer} onDone={() => setEditing(false)} />
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <Pill value={influencer.stage} />
            {influencer.niches.map((n) => (
              <span key={n} className="rounded-full bg-slate-100 px-2 py-0.5 text-xs dark:bg-slate-800">
                {n}
              </span>
            ))}
            {influencer.email && <span className="text-slate-500">{influencer.email}</span>}
          </div>
          {influencer.notes && <p className="whitespace-pre-wrap text-sm text-slate-600 dark:text-slate-300">{influencer.notes}</p>}
          {canEdit && (
            <div className="flex gap-2">
              <Button size="sm" variant="outline" onClick={() => setEditing(true)}>
                Edit
              </Button>
              <Button size="sm" variant="ghost" className="text-red-600" onClick={async () => (await confirmAction({ message: `Delete ${influencer.name}?`, destructive: true })) && remove.mutate()}>
                Delete
              </Button>
            </div>
          )}
        </>
      )}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold">Collaborations</h3>
          {canEdit && !adding && (
            <Button size="sm" variant="outline" onClick={() => setAdding(true)}>
              + New
            </Button>
          )}
        </div>
        {adding && <CollaborationForm influencer={influencer} onDone={() => setAdding(false)} />}
        {collabs.isError ? (
          <QueryErrorState error={collabs.error} what="collaborations" onRetry={() => collabs.refetch()} />
        ) : (
          <ul className="space-y-2">
            {(collabs.data?.collaborations || []).map((c) => (
              <CollaborationRow key={c._id} c={c} canEdit={canEdit} />
            ))}
            {!collabs.isLoading && !collabs.data?.collaborations.length && !adding && <li className="text-sm text-slate-500">No collaborations yet.</li>}
          </ul>
        )}
        {collabs.data && !collabs.data.ga4Connected && (
          <p className="text-xs text-slate-500">Connect Google Analytics in Analytics → Web traffic to see visits, conversions and revenue per creator.</p>
        )}
      </div>
    </aside>
  );
}

function Report() {
  const q = useQuery({ queryKey: ['influencers', 'report'], queryFn: influencersApi.report });
  if (q.isLoading) return <p className="text-sm text-slate-500">Loading…</p>;
  if (q.isError) return <QueryErrorState error={q.error} what="the influencer report" onRetry={() => q.refetch()} />;
  const rows = q.data!.rows;
  if (!rows.length) return <p className="rounded-2xl border border-dashed border-line p-8 text-center text-sm text-slate-500">Results appear here once collaborations have tracked links.</p>;
  return (
    <div className="overflow-x-auto rounded-2xl border border-line bg-card">
      <table className="min-w-full text-sm">
        <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500 dark:bg-slate-900">
          <tr>
            {['Creator', 'Collabs', 'Spend', 'Clicks', 'Cost / click', 'Visits', 'Conversions', 'Revenue', 'ROI', 'Promo uses'].map((h) => (
              <th key={h} className="px-3 py-2">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((r) => (
            <tr key={r.influencerId}>
              <td className="px-3 py-2 font-medium">
                {r.name} <span className="text-xs text-slate-500">{r.handle}</span>
              </td>
              <td className="px-3 py-2">{r.collaborations}</td>
              <td className="px-3 py-2">{money(r.spend)}</td>
              <td className="px-3 py-2">{r.clicks}</td>
              <td className="px-3 py-2">{r.costPerClick !== null ? money(r.costPerClick) : '—'}</td>
              <td className="px-3 py-2">{r.sessions ?? '—'}</td>
              <td className="px-3 py-2">{r.conversions ?? '—'}</td>
              <td className="px-3 py-2">{money(r.revenue)}</td>
              <td className={`px-3 py-2 font-semibold ${r.roi === null ? '' : r.roi >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>{r.roi === null ? '—' : `${r.roi}%`}</td>
              <td className="px-3 py-2">{r.promoRedemptions || '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {!q.data!.ga4Connected && <p className="p-3 text-xs text-slate-500">Revenue and ROI need Google Analytics connected. Spend is summed across currencies as entered.</p>}
    </div>
  );
}

export default function InfluencersPage() {
  const canEdit = useHasPermission('content:update');
  const [tab, setTab] = React.useState<'creators' | 'report'>('creators');
  const [stage, setStage] = React.useState('');
  const [search, setSearch] = React.useState('');
  const [query, setQuery] = React.useState('');
  const [selected, setSelected] = React.useState<string | null>(null);
  const [adding, setAdding] = React.useState(false);
  const list = useQuery({ queryKey: ['influencers', 'list', stage, query], queryFn: () => influencersApi.list({ stage: stage || undefined, q: query || undefined }) });
  const current = list.data?.find((i) => i._id === selected) || null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink">Influencers</h1>
          <p className="mt-1 text-sm text-slate-500">Creators you work with, their briefs, tracked links and results.</p>
        </div>
        <div className="flex gap-2">
          {(['creators', 'report'] as const).map((t) => (
            <Button key={t} size="sm" variant={tab === t ? 'primary' : 'outline'} onClick={() => setTab(t)}>
              {t === 'creators' ? 'Creators' : 'Results'}
            </Button>
          ))}
        </div>
      </div>

      {tab === 'report' ? (
        <Report />
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            {['', ...INFLUENCER_STAGES].map((s) => (
              <button
                key={s || 'all'}
                type="button"
                onClick={() => setStage(s)}
                className={`rounded-full px-3 py-1 text-sm font-medium capitalize ${stage === s ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900' : 'bg-card text-slate-600 ring-1 ring-line'}`}
              >
                {s ? label(s) : 'All'}
              </button>
            ))}
            <form
              className="ml-auto"
              onSubmit={(e) => {
                e.preventDefault();
                setQuery(search.trim());
              }}
            >
              <input className="rounded-lg border border-line bg-card px-3 py-1.5 text-sm" placeholder="Search name, handle, niche" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search creators" />
            </form>
            {canEdit && (
              <Button size="sm" onClick={() => setAdding(true)}>
                + Add creator
              </Button>
            )}
          </div>

          <div className={current || adding ? 'grid gap-6 xl:grid-cols-[1fr_460px]' : ''}>
            {list.isLoading ? (
              <p className="text-sm text-slate-500">Loading…</p>
            ) : list.isError ? (
              <QueryErrorState error={list.error} what="creators" onRetry={() => list.refetch()} />
            ) : list.data!.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-line p-10 text-center text-sm text-slate-500">{stage || query ? 'No creators match.' : 'No creators yet. Add the first one you work with.'}</p>
            ) : (
              <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-card">
                {list.data!.map((i) => (
                  <li key={i._id}>
                    <button type="button" onClick={() => (setSelected(i._id), setAdding(false))} className={`flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-canvas ${selected === i._id ? 'bg-indigo-50/60 dark:bg-indigo-950/30' : ''}`}>
                      <span>
                        <span className="font-medium">{i.name}</span>
                        <span className="block text-xs text-slate-500">
                          {i.handles[0] ? `${i.handles[0].handle} · ${i.handles[0].provider}` : 'No handle'}
                          {i.handles[0]?.followers ? ` · ${i.handles[0].followers.toLocaleString()} followers` : ''}
                        </span>
                      </span>
                      <Pill value={i.stage} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {adding ? (
              <aside className="rounded-2xl border border-line bg-card p-5">
                <h2 className="mb-3 text-lg font-semibold">Add creator</h2>
                <CreatorForm onDone={() => setAdding(false)} />
              </aside>
            ) : current ? (
              <CreatorDetail key={current._id} influencer={current} canEdit={canEdit} onClose={() => setSelected(null)} />
            ) : null}
          </div>
        </>
      )}
    </div>
  );
}
