'use client';

import { T } from '@/components/i18n/t';
import { useI18n } from '@/lib/i18n/provider';
import * as React from 'react';
import { useYoutubeStudio } from '../../../components/youtube/studio-context';
import { youtubeApi } from '../../../lib/api/youtube';
import { MetricCard, Spinner } from '@voxera/ui';

export default function YoutubeChannelPage() {
  const { t } = useI18n();
  const { accountId } = useYoutubeStudio();
  const [channel, setChannel] = React.useState<any>(null);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    let active = true;
    setChannel(null);
    setError(null);
    youtubeApi
      .getChannel(accountId)
      .then((data) => {
        if (active) setChannel(data);
      })
      .catch((err: Error) => {
        if (active) setError(err.message);
      });
    return () => {
      active = false;
    };
  }, [accountId]);

  if (error) return <p className="text-sm text-red-600">{error}</p>;
  if (!channel) return <Spinner />;

  const stats = channel.statistics || {};
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        {channel.thumbnails?.default?.url ? (
          <img src={channel.thumbnails.default.url} alt="" className="h-14 w-14 rounded-full" />
        ) : null}
        <div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white"><T k={channel.title} /></h2>
          <p className="text-sm text-slate-500">{channel.customUrl || channel.id}</p>
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard label={t('ui.analyticsBenchmarks.subscribers')} value={stats.subscriberCount || '0'} />
        <MetricCard label={t('ui.analyticsBenchmarks.views')} value={stats.viewCount || '0'} />
        <MetricCard label={t('ui.analyticsBenchmarks.videos')} value={stats.videoCount || '0'} />
        <MetricCard label={t('ui.youtube.uploadsPlaylist')} value={channel.uploadsPlaylistId ? 'Ready' : 'Missing'} />
      </div>
      <p className="max-w-3xl text-sm text-slate-600 dark:text-slate-300"><T k={channel.description} /></p>
    </div>
  );
}
