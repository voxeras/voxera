'use client';

import { T } from '@/components/i18n/t';
import { useI18n } from '@/lib/i18n/provider';
import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { QueryErrorState } from '@/components/feedback/query-error-state';
import { Button, Input, Badge } from '@voxera/ui';
import { analyticsDashboardsApi } from '@/lib/api/analytics-dashboards';
import { CompetitorProfile } from '@voxera/types';
import { confirmAction, notify } from '@/lib/feedback/notify';
import { fmt } from '../../../../lib/i18n/format';

export default function CompetitorBenchmarksPage() {
  const { t } = useI18n();
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [loadError, setLoadError] = useState<unknown>(null);
  const [competitors, setCompetitors] = useState<CompetitorProfile[]>([]);
  const [benchmarks, setBenchmarks] = useState<any>(null);
  const [showModal, setShowModal] = useState(false);
  const [name, setName] = useState('');
  const [provider, setProvider] = useState('instagram');
  const [externalAccountId, setExternalAccountId] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoadState('loading');
    try {
      const [compRes, benchRes] = await Promise.all([
        analyticsDashboardsApi.listCompetitors(),
        analyticsDashboardsApi.getBenchmarks(),
      ]);
      if (compRes) setCompetitors(compRes);
      if (benchRes) setBenchmarks(benchRes);
      setLoadState('ready');
    } catch (err) {
      // Show the failure; never fall back to an empty "nothing here" state.
      setLoadError(err);
      setLoadState('error');
    }
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !externalAccountId) return;

    setLoading(true);
    try {
      await analyticsDashboardsApi.addCompetitor({
        name,
        provider,
        externalAccountId,
      });
      setName('');
      setExternalAccountId('');
      setShowModal(false);
      await loadData();
    } catch (err: any) {
      notify.error(err.message || 'Failed to track competitor');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!(await confirmAction('Are you sure you want to stop tracking this competitor?'))) return;
    try {
      await analyticsDashboardsApi.deleteCompetitor(id);
      await loadData();
    } catch (err: any) {
      notify.error(err.message || 'Failed to remove competitor');
    }
  };

  return (
    <div className="max-w-6xl mx-auto p-8 space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-3">
            <Link href="/analytics/dashboards" className="text-sm text-slate-500 hover:text-slate-700 dark:hover:text-slate-300">
              &larr; Analytics Hub
            </Link>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white mt-2"><T k="ui.analyticsBenchmarks.competitorIntelligenceBenchmarks" /></h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            <T k="ui.analyticsBenchmarks.youtubeBlueskyAndRedditReturn" />
          </p>
        </div>
        <Button variant="primary" onClick={() => setShowModal(true)}>
          + Track Competitor
        </Button>
      </div>

      {/* Benchmark Metric Cards */}
      {benchmarks && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
            <div className="text-xs text-slate-500 dark:text-slate-400 uppercase font-medium"><T k="ui.analyticsBenchmarks.averageSubscribers" /></div>
            <div className="text-3xl font-extrabold text-slate-900 dark:text-white mt-2">
              {benchmarks.averageSubscribers == null ? '—' : fmt.number(Number(benchmarks.averageSubscribers))}
            </div>
            <div className="text-xs text-slate-400 mt-1">
              <T k="ui.analyticsBenchmarks.from" />{' '}{benchmarks.countedCompetitors || 0} of {benchmarks.trackedCompetitors} tracked accounts that returned counts
            </div>
          </div>
        </div>
      )}

      {/* Track Competitor Modal/Box */}
      {showModal && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white"><T k="ui.analyticsBenchmarks.trackNewCompetitorProfile" /></h2>
          <form onSubmit={handleAdd} className="space-y-4">
            <Input
              label={t('ui.analyticsBenchmarks.brandCompetitorName')}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t('ui.analyticsBenchmarks.eGAcmeTech')}
              fullWidth
            />
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                  <T k="ui.analyticsBenchmarks.socialNetwork" />
                </label>
                <select
                  value={provider}
                  onChange={(e) => setProvider(e.target.value)}
                  className="w-full text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 p-2.5 text-slate-900 dark:text-white"
                >
                  <option value="instagram">{'Instagram'}</option>
                  <option value="linkedin">{'LinkedIn'}</option>
                  <option value="twitter"><T k="ui.analyticsBenchmarks.twitterX" /></option>
                  <option value="facebook">{'Facebook'}</option>
                  <option value="youtube">{'YouTube'}</option>
                </select>
              </div>
              <Input
                label={t('ui.analyticsBenchmarks.accountHandleOrPageId')}
                value={externalAccountId}
                onChange={(e) => setExternalAccountId(e.target.value)}
                placeholder={t('ui.analyticsBenchmarks.acmetech')}
                fullWidth
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" type="button" onClick={() => setShowModal(false)}><T k="feedback.cancel" /></Button>
              <Button variant="primary" type="submit" isLoading={loading}><T k="ui.analyticsBenchmarks.startTracking" /></Button>
            </div>
          </form>
        </div>
      )}

      {/* Tracked Competitors Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800 text-slate-500">
            <tr>
              <th className="p-4 font-medium"><T k="ui.analyticsBenchmarks.brand" /></th>
              <th className="p-4 font-medium"><T k="ui.analyticsBenchmarks.platform" /></th>
              <th className="p-4 font-medium"><T k="ui.analyticsBenchmarks.subscribers" /></th>
              <th className="p-4 font-medium"><T k="ui.analyticsBenchmarks.views" /></th>
              <th className="p-4 font-medium"><T k="ui.analyticsBenchmarks.videos" /></th>
              <th className="p-4 font-medium text-right"><T k="cmd.actions" /></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
            {loadState === 'error' ? (
              <tr>
                <td colSpan={6} className="p-4">
                  <QueryErrorState error={loadError} what="competitor benchmarks" onRetry={() => loadData()} />
                </td>
              </tr>
            ) : loadState === 'loading' ? (
              <tr>
                <td colSpan={6}>
                  <span className="py-10 text-center text-sm text-slate-500"><T k="auto.loading" /></span>
                </td>
              </tr>
            ) : competitors.length === 0 ? (
              <tr>
                <td colSpan={7} className="p-8 text-center text-slate-500">
                  <T k="ui.analyticsBenchmarks.noCompetitorsTrackedYetAdd" />
                </td>
              </tr>
            ) : (
              competitors.map((c) => {
                const row = benchmarks?.competitors?.find((item: { id: string }) => item.id === c._id);
                return (
                <tr key={c._id}>
                  <td className="p-4 font-semibold text-slate-900 dark:text-white">{c.name}</td>
                  <td className="p-4">
                    <Badge variant="outline">{c.provider.toUpperCase()}</Badge>
                  </td>
                  <td className="p-4 text-xs text-slate-600 dark:text-slate-300" colSpan={row?.note ? 3 : 1}>
                    {row?.note || (row?.subscribers == null ? '—' : fmt.number(Number(row.subscribers)))}
                  </td>
                  {row?.note ? null : (
                    <>
                      <td className="p-4 text-xs font-mono">{fmt.number(Number(row?.views || 0))}</td>
                      <td className="p-4 text-xs font-mono">{fmt.number(Number(row?.videoCount || 0))}</td>
                    </>
                  )}
                  <td className="p-4 text-right">
                    <Button size="sm" variant="ghost" onClick={() => handleDelete(c._id)}>
                      <T k="common.remove" />
                    </Button>
                  </td>
                </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
