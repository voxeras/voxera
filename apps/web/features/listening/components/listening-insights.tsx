'use client';

import { T } from '@/components/i18n/t';
import { useI18n } from '@/lib/i18n/provider';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@voxera/ui';
import { apiClient } from '../../../lib/api/client';
import { QueryErrorState } from '../../../components/feedback/query-error-state';
import { fmt } from '../../../lib/i18n/format';

interface Topic {
  label: string;
  summary: string;
  sentiment: 'positive' | 'neutral' | 'negative' | 'mixed';
  share: number;
  exampleIds: string[];
}
interface TopicsResult {
  days: number;
  topics: Topic[];
  mentionCount: number;
  note?: string;
  generatedAt: string;
}
interface Digest {
  _id: string;
  periodStart: string;
  periodEnd: string;
  data: { total: number; previousTotal: number; change: number | null; negativeShare: number; summary: string; topics: Topic[] };
}

const TONE: Record<Topic['sentiment'], string> = {
  positive: 'bg-emerald-50 text-emerald-700',
  neutral: 'bg-slate-100 text-slate-600',
  negative: 'bg-red-50 text-red-700',
  mixed: 'bg-amber-50 text-amber-800',
};

/** AI topics and weekly digests for a listening stream. */
export function ListeningInsights({ streamId }: { streamId: string }) {
  const { t: i18nT } = useI18n();
  const client = useQueryClient();
  const [days, setDays] = React.useState(7);
  const [refreshing, setRefreshing] = React.useState(false);
  const topics = useQuery({
    queryKey: ['listening', streamId, 'topics', days],
    queryFn: () => apiClient.get<TopicsResult>(`/api/v1/listening/streams/${streamId}/topics?days=${days}`),
    staleTime: 10 * 60_000,
  });
  const digests = useQuery({ queryKey: ['listening', streamId, 'digests'], queryFn: () => apiClient.get<Digest[]>(`/api/v1/listening/streams/${streamId}/digests`) });

  async function refresh() {
    setRefreshing(true);
    try {
      const fresh = await apiClient.get<TopicsResult>(`/api/v1/listening/streams/${streamId}/topics?days=${days}&refresh=1`);
      client.setQueryData(['listening', streamId, 'topics', days], fresh);
    } finally {
      setRefreshing(false);
    }
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
      <section className="space-y-4 rounded-2xl border border-line bg-card p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-ink"><T k="ui.componentsListeningInsights.whatPeopleAreTalkingAbout" /></h2>
            <p className="text-xs text-slate-500"><T k="ui.componentsListeningInsights.aiGroupsRecentMentionsInto" /></p>
          </div>
          <div className="flex items-center gap-2">
            <select className="rounded-lg border border-line bg-white px-2 py-1 text-sm dark:bg-slate-900" value={days} onChange={(e) => setDays(Number(e.target.value))} aria-label={i18nT('ui.componentsListeningInsights.period')}>
              <option value={1}><T k="ui.componentsListeningInsights.last24Hours" /></option>
              <option value={7}><T k="ui.componentsListeningInsights.last7Days" /></option>
              <option value={30}><T k="ui.componentsListeningInsights.last30Days" /></option>
            </select>
            <Button size="sm" variant="outline" isLoading={refreshing} onClick={refresh}>
              <T k="ui.youtubeAnalytics.refresh" />
            </Button>
          </div>
        </div>
        {topics.isLoading ? (
          <p className="text-sm text-slate-500"><T k="ui.componentsListeningInsights.findingTopics" /></p>
        ) : topics.isError ? (
          <QueryErrorState error={topics.error} what="topics" onRetry={() => topics.refetch()} />
        ) : topics.data!.topics.length === 0 ? (
          <p className="text-sm text-slate-500">{topics.data!.note || 'No clear topics yet.'}</p>
        ) : (
          <ul className="space-y-3">
            {topics.data!.topics.map((t) => (
              <li key={t.label} className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-sm">
                  <span className="font-medium"><T k={t.label} /></span>
                  <span className="flex items-center gap-2">
                    <span className={`rounded-full px-2 py-0.5 text-xs font-semibold capitalize ${TONE[t.sentiment]}`}>{t.sentiment}</span>
                    <span className="w-10 text-right text-xs text-slate-500">{t.share}%</span>
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800">
                  <div className="h-1.5 rounded-full bg-indigo-500" style={{ width: `${t.share}%` }} />
                </div>
                <p className="text-xs text-slate-500">{t.summary}</p>
              </li>
            ))}
            <li className="text-xs text-slate-400"><T k="ui.componentsListeningInsights.basedOn" />{' '}{topics.data!.mentionCount} mentions.</li>
          </ul>
        )}
      </section>
      <section className="space-y-3 rounded-2xl border border-line bg-card p-6">
        <h2 className="text-base font-semibold text-ink"><T k="ui.componentsListeningInsights.weeklyDigests" /></h2>
        <p className="text-xs text-slate-500"><T k="ui.componentsListeningInsights.sentToTheWorkspaceEvery" /></p>
        {digests.isError ? (
          <QueryErrorState error={digests.error} what="digests" onRetry={() => digests.refetch()} />
        ) : (digests.data || []).length === 0 ? (
          <p className="text-sm text-slate-500"><T k="ui.componentsListeningInsights.theFirstDigestArrivesWithin" /></p>
        ) : (
          <ul className="space-y-3">
            {digests.data!.map((d) => (
              <li key={d._id} className="rounded-xl border border-line p-3 text-sm">
                <p className="text-xs text-slate-500">
                  {fmt.date(d.periodStart)} – {fmt.date(d.periodEnd)}
                </p>
                <p className="mt-1">{d.data.summary}</p>
                {d.data.topics?.[0] && <p className="mt-1 text-xs text-slate-500">Top topic: <T k={d.data.topics[0].label} /></p>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
