'use client';

import { T } from '@/components/i18n/t';
import { useI18n } from '@/lib/i18n/provider';
import * as React from 'react';
import { useYoutubeStudio } from '../../../../components/youtube/studio-context';
import { youtubeApi } from '../../../../lib/api/youtube';
import { Button, Input, Select, Spinner } from '@voxera/ui';

export default function YoutubeCommentsPage() {
  const { t } = useI18n();
  const { accountId } = useYoutubeStudio();
  const [videoId, setVideoId] = React.useState('');
  const [moderationStatus, setModerationStatus] = React.useState('');
  const [comments, setComments] = React.useState<any[]>([]);
  const [drafts, setDrafts] = React.useState<Record<string, string>>({});
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await youtubeApi.listComments(accountId, {
        videoId: videoId || undefined,
        moderationStatus: moderationStatus || undefined,
      });
      setComments(data.comments || []);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [accountId, videoId, moderationStatus]);

  React.useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <Input label={t('ui.youtubeAnalytics.videoId')} value={videoId} onChange={(event) => setVideoId(event.target.value)} hint={t('comments.emptyListsTheChannel')} />
        <Select
          label={t('ui.youtubeComments.moderation')}
          value={moderationStatus}
          options={[
            { value: '', label: 'Published' },
            { value: 'heldForReview', label: 'Held for review' },
            { value: 'likelySpam', label: 'Likely spam' },
          ]}
          onChange={(event) => setModerationStatus(event.target.value)}
        />
        <Button className="mt-6" variant="outline" onClick={load}>
          <T k="ui.youtubeAnalytics.refresh" />
        </Button>
      </div>
      {error ? <p className="text-sm text-red-600">{error}</p> : null}
      {loading ? <Spinner /> : null}
      <div className="space-y-3">
        {comments.map((comment) => (
          <article key={comment.id} className="rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
            <p className="text-sm font-medium text-slate-900 dark:text-white">{comment.author}</p>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{comment.text}</p>
            <p className="mt-1 text-xs text-slate-400">
              {comment.videoId} · {comment.moderationStatus} · {comment.totalReplyCount} replies
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {['published', 'heldForReview', 'rejected', 'likelySpam'].map((status) => (
                <Button
                  key={status}
                  size="sm"
                  variant="outline"
                  onClick={() => youtubeApi.moderateComment(accountId, comment.id, status).then(load).catch((err: Error) => setError(err.message))}
                >
                  {status}
                </Button>
              ))}
              <Button
                size="sm"
                variant="danger"
                onClick={() => youtubeApi.deleteComment(accountId, comment.id).then(load).catch((err: Error) => setError(err.message))}
              >
                <T k="common.delete" />
              </Button>
            </div>
            <div className="mt-3 flex gap-2">
              <Input
                value={drafts[comment.id] || ''}
                placeholder={t('ui.youtubeComments.replyOrReplacementText')}
                onChange={(event) => setDrafts((current) => ({ ...current, [comment.id]: event.target.value }))}
              />
              <Button
                size="sm"
                onClick={() =>
                  youtubeApi.replyComment(accountId, comment.id, drafts[comment.id] || '').then(load).catch((err: Error) => setError(err.message))
                }
              >
                <T k="common.reply" />
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={() =>
                  youtubeApi.updateComment(accountId, comment.id, drafts[comment.id] || '').then(load).catch((err: Error) => setError(err.message))
                }
              >
                <T k="common.edit" />
              </Button>
            </div>
            {(comment.replies || []).map((reply: any) => (
              <p key={reply.id} className="mt-2 pl-4 text-xs text-slate-500">
                {reply.author}: {reply.text}
              </p>
            ))}
          </article>
        ))}
      </div>
    </div>
  );
}
