'use client';

import * as React from 'react';
import { useYoutubeStudio } from '../../../../components/youtube/studio-context';
import { youtubeApi } from '../../../../lib/api/youtube';
import { Button, Input, Select, Spinner } from '@voxera/ui';

export default function YoutubeMorePage() {
  const { accountId, capabilities } = useYoutubeStudio();
  const [subscriptions, setSubscriptions] = React.useState<any[]>([]);
  const [activities, setActivities] = React.useState<any[]>([]);
  const [reporting, setReporting] = React.useState<any>(null);
  const [memberships, setMemberships] = React.useState<any>(null);
  const [channelId, setChannelId] = React.useState('');
  const [reportTypeId, setReportTypeId] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(true);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [subs, acts, reports, members] = await Promise.all([
        youtubeApi.listSubscriptions(accountId),
        youtubeApi.listActivities(accountId),
        youtubeApi.reporting(accountId).catch((err: Error) => ({ error: err.message, reportTypes: [], jobs: [] })),
        capabilities?.memberships ? youtubeApi.memberships(accountId) : Promise.resolve({ enabled: false, levels: [], members: [] }),
      ]);
      setSubscriptions(subs.subscriptions || []);
      setActivities(acts);
      setReporting(reports);
      setMemberships(members);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [accountId, capabilities?.memberships]);

  React.useEffect(() => {
    load();
  }, [load]);

  if (loading) return <Spinner />;

  return (
    <div className="space-y-4">
      <p className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
        YouTube does not offer community posts or thumbnail A/B tests through the Data API, so those actions are not available here.
      </p>
    <div className="space-y-8">
      {error ? <p className="text-sm text-red-600">{error}</p> : null}
      <section className="space-y-3">
        <h2 className="font-semibold text-slate-900 dark:text-white">Subscriptions</h2>
        <p className="text-xs text-slate-500">Channels this Google account subscribes to. YouTube does not provide a subscriber export.</p>
        <div className="flex gap-2">
          <Input label="Channel id" value={channelId} onChange={(event) => setChannelId(event.target.value)} />
          <Button className="mt-6" onClick={() => youtubeApi.subscribe(accountId, channelId).then(load)}>
            Subscribe
          </Button>
        </div>
        <ul className="space-y-2">
          {subscriptions.map((subscription) => (
            <li key={subscription.id} className="flex items-center justify-between text-sm">
              <span>{subscription.title}</span>
              <Button size="sm" variant="outline" onClick={() => youtubeApi.unsubscribe(accountId, subscription.id).then(load)}>
                Unsubscribe
              </Button>
            </li>
          ))}
        </ul>
      </section>
      <section className="space-y-2">
        <h2 className="font-semibold text-slate-900 dark:text-white">Activity</h2>
        <ul className="space-y-1 text-sm text-slate-600 dark:text-slate-300">
          {activities.map((activity) => (
            <li key={activity.id}>
              {activity.type}: {activity.title}
            </li>
          ))}
        </ul>
      </section>
      <section className="space-y-3">
        <h2 className="font-semibold text-slate-900 dark:text-white">Bulk reporting</h2>
        {reporting?.error ? <p className="text-sm text-red-600">{reporting.error}</p> : null}
        <Select
          label="Report type"
          value={reportTypeId}
          options={[
            { value: '', label: 'Choose a report' },
            ...(reporting?.reportTypes || []).map((type: any) => ({ value: type.id, label: type.name || type.id })),
          ]}
          onChange={(event) => setReportTypeId(event.target.value)}
        />
        <div className="flex gap-2">
          <Button
            disabled={!reportTypeId}
            onClick={() => youtubeApi.createReportingJob(accountId, reportTypeId).then(load)}
          >
            Create job
          </Button>
          <Button variant="outline" onClick={() => youtubeApi.syncReporting(accountId).then(load)}>
            Download completed reports
          </Button>
        </div>
        <ul className="text-sm text-slate-600">
          {(reporting?.jobs || []).map((job: any) => (
            <li key={job.id}>
              {job.name || job.reportTypeId} · {job.id}
            </li>
          ))}
        </ul>
      </section>
      {capabilities?.memberships ? (
        <section className="space-y-2">
          <h2 className="font-semibold text-slate-900 dark:text-white">Memberships</h2>
          <div className="text-sm text-slate-600 dark:text-slate-300">
            <p>{memberships?.levels?.length || 0} levels</p>
            <ul className="mt-2 space-y-1">
              {(memberships?.levels || []).map((level: any) => (
                <li key={level.id}>{level.snippet?.displayName || level.id}</li>
              ))}
            </ul>
            <p className="mt-2">{memberships?.members?.length || 0} members</p>
            <ul className="mt-2 space-y-1">
              {(memberships?.members || []).map((member: any) => (
                <li key={member.id}>{member.snippet?.memberDetails?.displayName || member.id}</li>
              ))}
            </ul>
          </div>
        </section>
      ) : null}
    </div>
    </div>
  );
}
