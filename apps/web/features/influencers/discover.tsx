'use client';

import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@voxera/ui';
import { discoveryApi, type CreatorNetwork, type CreatorSearchFilters, type CreatorSummary } from '../../lib/api/influencers';
import { notify } from '../../lib/feedback/notify';
import { useI18n } from '../../lib/i18n/provider';
import { fmt } from '../../lib/i18n/format';
import { T } from '../../components/i18n/t';

const NETWORKS: CreatorNetwork[] = ['instagram', 'tiktok', 'youtube'];
const input = 'w-full rounded-lg border border-line bg-white px-2 py-1.5 text-sm dark:bg-slate-900';
const errorText = (err: unknown) => (err instanceof Error && err.message ? err.message : 'Something went wrong. Please try again.');
const pct = (n: number | null | undefined) => (n == null ? '—' : fmt.percent(n, 1));

/** Location search for creator or audience filters (vendor location ids). */
function LocationPicker({ network, label, value, onChange }: { network: CreatorNetwork; label: string; value: Array<{ id: number; name: string }>; onChange: (v: Array<{ id: number; name: string }>) => void }) {
  const { t } = useI18n();
  const [q, setQ] = React.useState('');
  const [debounced, setDebounced] = React.useState('');
  React.useEffect(() => {
    const id = setTimeout(() => setDebounced(q.trim()), 300);
    return () => clearTimeout(id);
  }, [q]);
  const options = useQuery({ queryKey: ['discover', 'locations', network, debounced], queryFn: () => discoveryApi.locations(network, debounced), enabled: debounced.length >= 2, staleTime: 3_600_000 });
  return (
    <div className="space-y-1 text-xs text-slate-500">
      <span>{label}</span>
      <div className="flex flex-wrap gap-1">
        {value.map((l) => (
          <button key={l.id} type="button" className="rounded-full bg-indigo-50 px-2 py-0.5 text-indigo-700 dark:bg-indigo-950/40" onClick={() => onChange(value.filter((x) => x.id !== l.id))} aria-label={`${l.name} ✕`}>
            {l.name} ✕
          </button>
        ))}
      </div>
      <input className={input} value={q} placeholder={t('disc.locationPlaceholder')} onChange={(e) => setQ(e.target.value)} aria-label={label} />
      {options.data?.length && q ? (
        <ul className="max-h-40 overflow-y-auto rounded-lg border border-line bg-card text-sm">
          {options.data
            .filter((o) => !value.some((v) => v.id === o.id))
            .map((o) => (
              <li key={o.id}>
                <button
                  type="button"
                  className="w-full px-2 py-1 text-left hover:bg-slate-50 dark:hover:bg-slate-800"
                  onClick={() => {
                    onChange([...value, o].slice(0, 10));
                    setQ('');
                  }}
                >
                  {o.name}
                </button>
              </li>
            ))}
        </ul>
      ) : null}
    </div>
  );
}

function AudiencePanel({ creator, canEdit, onClose }: { creator: CreatorSummary; canEdit: boolean; onClose: () => void }) {
  const { t } = useI18n();
  const client = useQueryClient();
  const profile = useQuery({ queryKey: ['discover', 'profile', creator.network, creator.externalId], queryFn: () => discoveryApi.profile(creator.network, creator.externalId), staleTime: 3_600_000 });
  const add = useMutation({
    mutationFn: () => discoveryApi.add(creator.network, creator.externalId),
    onSuccess: (r) => {
      notify.success(r.created ? t('disc.added') : t('disc.alreadyAdded'));
      client.invalidateQueries({ queryKey: ['influencers'] });
      client.invalidateQueries({ queryKey: ['discover', 'status'] });
    },
    onError: (err) => notify.error(errorText(err)),
  });
  React.useEffect(() => {
    if (profile.isSuccess) client.invalidateQueries({ queryKey: ['discover', 'status'] });
  }, [profile.isSuccess, client]);
  const p = profile.data;
  return (
    <aside className="space-y-3 rounded-2xl border border-line bg-card p-4 text-sm">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-semibold text-ink">{creator.fullName || creator.username}</p>
          <p className="text-xs text-slate-500">
            @{creator.username} · {creator.network}
          </p>
        </div>
        <Button size="sm" variant="ghost" onClick={onClose}>
          <T k="common.close" />
        </Button>
      </div>
      {profile.isLoading ? <p className="text-xs text-slate-500">…</p> : null}
      {profile.isError ? <p className="text-xs text-red-600">{errorText(profile.error)}</p> : null}
      {p ? (
        <>
          {p.bio ? <p className="text-xs text-slate-600 dark:text-slate-300">{p.bio}</p> : null}
          <dl className="grid grid-cols-2 gap-2 text-xs">
            <div>
              <dt className="text-slate-500">
                <T k="disc.colFollowers" />
              </dt>
              <dd className="font-semibold tabular-nums">{fmt.compact(p.followers)}</dd>
            </div>
            <div>
              <dt className="text-slate-500">
                <T k="disc.colEngagement" />
              </dt>
              <dd className="font-semibold tabular-nums">{pct(p.engagementRate)}</dd>
            </div>
            <div>
              <dt className="text-slate-500">
                <T k="disc.credibilityLabel" />
              </dt>
              <dd className={`font-semibold tabular-nums ${p.audience.credibility != null && p.audience.credibility < 0.6 ? 'text-red-600' : ''}`}>{pct(p.audience.credibility)}</dd>
            </div>
          </dl>
          {p.audience.topCountries.length ? (
            <div className="text-xs">
              <p className="mb-1 text-slate-500">
                <T k="disc.topCountries" />
              </p>
              <ul className="space-y-1">
                {p.audience.topCountries.map((c) => (
                  <li key={c.code} className="flex items-center gap-2">
                    <span className="w-24 truncate">{c.name}</span>
                    <span className="h-2 flex-1 rounded bg-slate-100 dark:bg-slate-800">
                      <span className="block h-2 rounded bg-indigo-500" style={{ width: `${Math.round(c.share * 100)}%` }} />
                    </span>
                    <span className="w-10 text-right tabular-nums">{pct(c.share)}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          {p.audience.genders.length || p.audience.ages.length ? (
            <p className="text-xs text-slate-500">
              {p.audience.genders.length ? (
                <>
                  <T k="disc.genders" />: {p.audience.genders.map((g) => `${g.gender.toLowerCase()} ${pct(g.share)}`).join(', ')}
                </>
              ) : null}
              {p.audience.ages.length ? (
                <>
                  {' · '}
                  <T k="disc.ages" />: {p.audience.ages.slice(0, 3).map((a) => `${a.range} ${pct(a.share)}`).join(', ')}
                </>
              ) : null}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            {canEdit ? (
              <Button size="sm" variant="primary" isLoading={add.isPending} onClick={() => add.mutate()}>
                <T k="disc.add" />
              </Button>
            ) : null}
            {p.url ? (
              <a href={p.url} target="_blank" rel="noreferrer" className="self-center text-xs font-semibold text-indigo-600 underline">
                <T k="disc.viewProfile" />
              </a>
            ) : null}
          </div>
        </>
      ) : null}
    </aside>
  );
}

export function DiscoverCreators({ canEdit }: { canEdit: boolean }) {
  const { t } = useI18n();
  const status = useQuery({ queryKey: ['discover', 'status'], queryFn: () => discoveryApi.status() });
  const [network, setNetwork] = React.useState<CreatorNetwork>('instagram');
  const [keywords, setKeywords] = React.useState('');
  const [minF, setMinF] = React.useState('');
  const [maxF, setMaxF] = React.useState('');
  const [er, setEr] = React.useState('');
  const [creatorLoc, setCreatorLoc] = React.useState<Array<{ id: number; name: string }>>([]);
  const [audienceLoc, setAudienceLoc] = React.useState<Array<{ id: number; name: string }>>([]);
  const [credible, setCredible] = React.useState(true);
  const [selected, setSelected] = React.useState<CreatorSummary | null>(null);
  const [page, setPage] = React.useState(1);
  const [results, setResults] = React.useState<{ creators: CreatorSummary[]; total: number; cached: boolean } | null>(null);
  const client = useQueryClient();

  const filters = (p: number): CreatorSearchFilters => ({
    network,
    ...(keywords.trim() ? { keywords: keywords.trim() } : {}),
    ...(minF ? { followersMin: Number(minF) } : {}),
    ...(maxF ? { followersMax: Number(maxF) } : {}),
    ...(er ? { engagementRateMin: Number(er) / 100 } : {}),
    ...(creatorLoc.length ? { creatorLocationIds: creatorLoc.map((l) => l.id) } : {}),
    ...(audienceLoc.length ? { audienceLocationIds: audienceLoc.map((l) => l.id) } : {}),
    ...(credible ? { credibilityMin: 0.6 } : {}),
    page: p,
  });
  const search = useMutation({
    mutationFn: (p: number) => discoveryApi.search(filters(p)),
    onSuccess: (r, p) => {
      setPage(p);
      setResults((cur) => (p > 1 && cur ? { ...r, creators: [...cur.creators, ...r.creators] } : r));
      client.invalidateQueries({ queryKey: ['discover', 'status'] });
    },
    onError: (err) => notify.error(errorText(err)),
  });

  const s = status.data;
  if (s && !s.available) {
    return <p className="rounded-2xl border border-dashed border-line p-6 text-sm text-slate-500">{t('disc.unavailable')}</p>;
  }
  const usage = (u: { used: number; limit: number | null } | undefined, key: 'disc.searchesUsed' | 'disc.reportsUsed') =>
    !u ? '' : u.limit == null ? t('disc.noLimit') : t(key, { used: String(u.used), limit: String(u.limit) });

  return (
    <div className="space-y-4">
      {s ? (
        <p className="text-xs text-slate-500">
          {usage(s.searches, 'disc.searchesUsed')} · {usage(s.reports, 'disc.reportsUsed')}
        </p>
      ) : null}
      <form
        className="grid gap-3 rounded-2xl border border-line bg-card p-4 md:grid-cols-3"
        onSubmit={(e) => {
          e.preventDefault();
          setSelected(null);
          search.mutate(1);
        }}
      >
        <label className="text-xs text-slate-500">
          <T k="disc.network" />
          <select className={input} value={network} onChange={(e) => setNetwork(e.target.value as CreatorNetwork)}>
            {NETWORKS.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs text-slate-500 md:col-span-2">
          <T k="disc.keywords" />
          <input className={input} value={keywords} maxLength={200} onChange={(e) => setKeywords(e.target.value)} />
        </label>
        <label className="text-xs text-slate-500">
          <T k="disc.followersMin" />
          <input className={input} type="number" min={0} value={minF} onChange={(e) => setMinF(e.target.value)} />
        </label>
        <label className="text-xs text-slate-500">
          <T k="disc.followersMax" />
          <input className={input} type="number" min={0} value={maxF} onChange={(e) => setMaxF(e.target.value)} />
        </label>
        <label className="text-xs text-slate-500">
          <T k="disc.engagement" />
          <input className={input} type="number" min={0} max={100} step="0.1" value={er} onChange={(e) => setEr(e.target.value)} />
        </label>
        <LocationPicker network={network} label={t('disc.creatorLocation')} value={creatorLoc} onChange={setCreatorLoc} />
        <LocationPicker network={network} label={t('disc.audienceLocation')} value={audienceLoc} onChange={setAudienceLoc} />
        <div className="flex flex-col justify-end gap-2">
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={credible} onChange={(e) => setCredible(e.target.checked)} />
            <T k="disc.credibility" />
          </label>
          <Button size="sm" variant="primary" type="submit" isLoading={search.isPending && page === 1}>
            <T k="disc.search" />
          </Button>
        </div>
      </form>

      {results ? (
        <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
          <div className="space-y-2">
            <p className="text-xs text-slate-500">
              {t('disc.results', { total: fmt.number(results.total) })}
              {results.cached ? ` · ${t('disc.cached')}` : ''}
            </p>
            {results.creators.length ? (
              <div className="overflow-x-auto rounded-2xl border border-line">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500 dark:bg-slate-900">
                    <tr>
                      <th className="px-3 py-2">{t('disc.colCreator')}</th>
                      <th className="px-3 py-2 text-right">{t('disc.colFollowers')}</th>
                      <th className="px-3 py-2 text-right">{t('disc.colEngagement')}</th>
                      <th className="px-3 py-2" />
                    </tr>
                  </thead>
                  <tbody>
                    {results.creators.map((c) => (
                      <tr key={`${c.network}:${c.externalId}`} className={`border-t border-line ${selected?.externalId === c.externalId ? 'bg-indigo-50/50 dark:bg-indigo-950/20' : ''}`}>
                        <td className="px-3 py-2">
                          <span className="flex items-center gap-2">
                            {c.picture ? <img src={c.picture} alt="" className="h-8 w-8 rounded-full object-cover" referrerPolicy="no-referrer" /> : null}
                            <span>
                              <span className="block font-medium">{c.fullName || c.username}</span>
                              <span className="block text-xs text-slate-500">@{c.username}</span>
                            </span>
                          </span>
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums">{fmt.compact(c.followers)}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{pct(c.engagementRate)}</td>
                        <td className="px-3 py-2 text-right">
                          <Button size="sm" variant="outline" onClick={() => setSelected(c)}>
                            <T k="disc.audience" />
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-sm text-slate-500">{t('disc.noResults')}</p>
            )}
            {results.creators.length < results.total ? (
              <Button size="sm" variant="outline" isLoading={search.isPending && page > 0} onClick={() => search.mutate(page + 1)}>
                <T k="disc.more" />
              </Button>
            ) : null}
          </div>
          <div>
            {selected ? (
              <AudiencePanel key={selected.externalId} creator={selected} canEdit={canEdit} onClose={() => setSelected(null)} />
            ) : (
              <p className="text-xs text-slate-500">{t('disc.reportCost')}</p>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
