'use client';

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
        <Input label="Start" type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} />
        <Input label="End" type="date" value={endDate} onChange={(event) => setEndDate(event.target.value)} />
        {report === 'retention' ? (
          <Input label="Video id" value={videoId} onChange={(event) => setVideoId(event.target.value)} />
        ) : null}
        <Button className="mt-6" variant="outline" onClick={() => load(true)}>
          Refresh
        </Button>
      </div>
      {capabilities?.monetary ? <p className="text-xs text-slate-500">Revenue columns are included on the overview.</p> : null}
      {error ? <p className="text-sm text-red-600">{error}</p> : null}
      {loading ? <Spinner /> : null}
      {report === 'overview' && data ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <MetricCard label="Views" value={summary.views ?? 0} />
          <MetricCard label="Watch time (min)" value={summary.estimatedMinutesWatched ?? 0} />
          <MetricCard label="Avg view duration" value={summary.averageViewDuration ?? 0} />
          <MetricCard label="Subscribers gained" value={summary.subscribersGained ?? 0} />
          <MetricCard label="Subscribers lost" value={summary.subscribersLost ?? 0} />
          <MetricCard label="Likes" value={summary.likes ?? 0} />
          <MetricCard label="Comments" value={summary.comments ?? 0} />
          <MetricCard label="Shares" value={summary.shares ?? 0} />
          {summary.estimatedRevenue !== undefined ? <MetricCard label="Estimated revenue" value={summary.estimatedRevenue} /> : null}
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
