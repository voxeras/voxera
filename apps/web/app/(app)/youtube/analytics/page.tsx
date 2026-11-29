'use client';

import { T } from '@/components/i18n/t';
import { useI18n } from '@/lib/i18n/provider';
import * as React from 'react';
import { useYoutubeStudio } from '../../../../components/youtube/studio-context';
import { youtubeApi } from '../../../../lib/api/youtube';
import { Button, Input, MetricCard, Spinner } from '@voxera/ui';

const reports = ['overview', 'timeseries', 'videos', 'country', 'traffic', 'device', 'demographics', 'retention'];

function defaultRange() {
  const end = new Date();
  const start = new Date(Date.now() - 28 * 86400000);
  return { startDate: start.toISOString().slice(0, 10), endDate: end.toISOString().slice(0, 10) };
}

export default function YoutubeAnalyticsPage() {
  const { t } = useI18n();
  const { accountId, capabilities } = useYoutubeStudio();
  const initial = defaultRange();
  const [startDate, setStartDate] = React.useState(initial.startDate);
  const [endDate, setEndDate] = React.useState(initial.endDate);
  const [report, setReport] = React.useState('overview');
  const [videoId, setVideoId] = React.useState('');
  const [data, setData] = React.useState<any>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);

  const load = React.useCallback(
    async (refresh = false) => {
      setLoading(true);
      setError(null);
      try {
        const next = await youtubeApi.analytics(accountId, {
          report,
          startDate,
          endDate,
          videoId: report === 'retention' ? videoId : undefined,
          refresh: refresh ? '1' : undefined,
        });
        setData(next);
      } catch (err: any) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    },
    [accountId, report, startDate, endDate, videoId]
  );

  React.useEffect(() => {
    if (report === 'retention' && !videoId) return;
    load();
  }, [load, report, videoId]);

  const summary = data?.summary || {};
  const rows: Array<Record<string, string | number>> = data?.rows || [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {reports.map((name) => (
          <Button key={name} size="sm" variant={report === name ? 'primary' : 'outline'} onClick={() => setReport(name)}>
            {name}
          </Button>
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-4">
        <Input label={t('video.start')} type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} />
        <Input label={t('bot.type.end')} type="date" value={endDate} onChange={(event) => setEndDate(event.target.value)} />
        {report === 'retention' ? (
          <Input label={t('ui.youtubeAnalytics.videoId')} value={videoId} onChange={(event) => setVideoId(event.target.value)} />
        ) : null}
        <Button className="mt-6" variant="outline" onClick={() => load(true)}>
          <T k="ui.youtubeAnalytics.refresh" />
        </Button>
      </div>
      {capabilities?.monetary ? <p className="text-xs text-slate-500"><T k="ui.youtubeAnalytics.revenueColumnsAreIncludedOn" /></p> : null}
      {error ? <p className="text-sm text-red-600">{error}</p> : null}
      {loading ? <Spinner /> : null}
      {report === 'overview' && data ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <MetricCard label={t('ui.analyticsBenchmarks.views')} value={summary.views ?? 0} />
          <MetricCard label={t('ui.youtubeAnalytics.watchTimeMin')} value={summary.estimatedMinutesWatched ?? 0} />
          <MetricCard label={t('ui.youtubeAnalytics.avgViewDuration')} value={summary.averageViewDuration ?? 0} />
          <MetricCard label={t('ui.youtubeAnalytics.subscribersGained')} value={summary.subscribersGained ?? 0} />
          <MetricCard label={t('ui.youtubeAnalytics.subscribersLost')} value={summary.subscribersLost ?? 0} />
          <MetricCard label={t('ui.youtubeAnalytics.likes')} value={summary.likes ?? 0} />
          <MetricCard label={t('common.comments')} value={summary.comments ?? 0} />
          <MetricCard label={t('ui.youtubeAnalytics.shares')} value={summary.shares ?? 0} />
          {summary.estimatedRevenue !== undefined ? <MetricCard label={t('ui.youtubeAnalytics.estimatedRevenue')} value={summary.estimatedRevenue} /> : null}
        </div>
      ) : null}
      {report !== 'overview' && rows.length ? (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800">
          <table className="min-w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-slate-900">
              <tr>
                {Object.keys(rows[0]).map((key) => (
                  <th key={key} className="px-3 py-2 font-medium">
                    {key}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, index) => (
                <tr key={index} className="border-t border-slate-200 dark:border-slate-800">
                  {Object.values(row).map((value, cell) => (
                    <td key={cell} className="px-3 py-2">
                      {String(value)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  );
}
