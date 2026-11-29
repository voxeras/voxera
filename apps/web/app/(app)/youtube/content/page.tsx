'use client';

import { T } from '@/components/i18n/t';
import * as React from 'react';
import Link from 'next/link';
import { useYoutubeStudio } from '../../../../components/youtube/studio-context';
import { youtubeApi } from '../../../../lib/api/youtube';
import { Button, Spinner } from '@voxera/ui';

const filters = ['all', 'public', 'unlisted', 'private', 'scheduled'];

export default function YoutubeContentPage() {
  const { accountId } = useYoutubeStudio();
  const [privacy, setPrivacy] = React.useState('all');
  const [page, setPage] = React.useState<any>(null);
  const [pageToken, setPageToken] = React.useState<string | undefined>();
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(true);

  const load = React.useCallback(() => {
    setLoading(true);
    setError(null);
    youtubeApi
      .listVideos(accountId, { privacy, pageToken })
      .then(setPage)
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, [accountId, privacy, pageToken]);

  React.useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {filters.map((filter) => (
          <Button
            key={filter}
            size="sm"
            variant={privacy === filter ? 'primary' : 'outline'}
            onClick={() => {
              setPageToken(undefined);
              setPrivacy(filter);
            }}
          >
            {filter}
          </Button>
        ))}
      </div>
      {error ? <p className="text-sm text-red-600">{error}</p> : null}
      {loading ? <Spinner /> : null}
      <div className="divide-y divide-slate-200 overflow-hidden rounded-2xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
        {(page?.videos || []).map((video: any) => (
          <Link
            key={video.id}
            href={`/youtube/content/${video.id}`}
            className="flex items-center gap-3 bg-white p-3 hover:bg-slate-50 dark:bg-slate-950 dark:hover:bg-slate-900"
          >
            {video.thumbnails?.medium?.url || video.thumbnails?.default?.url ? (
              <img
                src={video.thumbnails.medium?.url || video.thumbnails.default.url}
                alt=""
                className="h-16 w-28 rounded-lg object-cover"
              />
            ) : (
              <div className="h-16 w-28 rounded-lg bg-slate-200" />
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium text-slate-900 dark:text-white"><T k={video.title} /></p>
              <p className="text-xs text-slate-500">
                {video.scheduled ? 'scheduled' : video.privacyStatus}
                {video.isShort ? ' · Short' : ''} · {video.statistics.viewCount} views
                {video.processingStatus && video.processingStatus !== 'succeeded'
                  ? ` · ${video.processingStatus}`
                  : ''}
              </p>
            </div>
          </Link>
        ))}
        {!loading && (page?.videos || []).length === 0 ? (
          <p className="p-6 text-sm text-slate-500"><T k="ui.youtubeContent.noVideosInThisView" /></p>
        ) : null}
      </div>
      {page?.nextPageToken ? (
        <Button size="sm" variant="outline" onClick={() => setPageToken(page.nextPageToken)}>
          <T k="common.nextPage" />
        </Button>
      ) : null}
    </div>
  );
}
