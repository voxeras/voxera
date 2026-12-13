'use client';

import * as React from 'react';
import { studioApi } from '../../lib/api/studios';
import { useStudio } from './studio-shell';
import { Button, Input, Spinner } from '@voxera/ui';
import { useI18n } from '../../lib/i18n/provider';
import { PromotePanel } from '../ads/promote-panel';

export function PostStudio({
  listPath,
  commentsPath,
  replyPath,
  replyTo = 'comment',
  hidePath,
  deleteCommentPath,
  editable,
  canDelete = true,
  insights = false,
  insightsParam,
  commentsEnabled = true,
  layout = 'list',
  itemActions,
}: {
  listPath: string;
  commentsPath?: (id: string) => string;
  replyPath?: (id: string) => string;
  replyTo?: 'post' | 'comment';
  hidePath?: (id: string) => string;
  deleteCommentPath?: (id: string) => string;
  editable?: boolean;
  canDelete?: boolean;
  insights?: boolean;
  insightsParam?: string;
  commentsEnabled?: boolean;
  layout?: 'list' | 'grid';
  itemActions?: (item: any) => React.ReactNode;
}) {
  const { provider, accountId, capabilities } = useStudio();
  const { t } = useI18n();
  const [tab, setTab] = React.useState<'content' | 'comments' | 'insights'>('content');
  const [items, setItems] = React.useState<any[]>([]);
  const [pageToken, setPageToken] = React.useState<string | undefined>();
  const [nextToken, setNextToken] = React.useState<string | null>(null);
  const [selected, setSelected] = React.useState<any>(null);
  const [draft, setDraft] = React.useState('');
  const [reply, setReply] = React.useState('');
  const [comments, setComments] = React.useState<any[]>([]);
  const [report, setReport] = React.useState<any>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(true);

  const load = React.useCallback(() => {
    setLoading(true);
    setError(null);
    studioApi
      .list(provider, accountId, listPath, pageToken)
      .then((data) => {
        setItems(data.items || []);
        setNextToken(data.nextPageToken || null);
      })
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, [provider, accountId, listPath, pageToken]);

  const libraryBlocked = capabilities?.organization === false || capabilities?.videos === false;
  const waitsForCapabilities = provider === 'linkedin' || provider === 'tiktok';

  React.useEffect(() => {
    if (waitsForCapabilities && !capabilities) return;
    if (libraryBlocked) {
      setItems([]);
      setNextToken(null);
      setError(null);
      setLoading(false);
      return;
    }
    load();
  }, [load, libraryBlocked, capabilities, waitsForCapabilities]);

  const openComments = async (item: any) => {
    if (!commentsPath) return;
    setSelected(item);
    setTab('comments');
    setError(null);
    try {
      const data = await studioApi.list(provider, accountId, commentsPath(encodeURIComponent(item.id)));
      setComments(Array.isArray(data) ? data : data.comments || data.items || []);
    } catch (err: any) {
      setError(err.message);
    }
  };

  const sendReply = async (targetId: string) => {
    if (!replyPath) return;
    const source = selected?.id === targetId ? selected : comments.find((comment) => comment.id === targetId) || selected;
    await studioApi.post(provider, accountId, replyPath(encodeURIComponent(targetId)), {
      message: reply,
      text: reply,
      uri: source?.uri,
      cid: source?.cid,
      videoId: selected?.id || source?.videoId,
    });
    setReply('');
    if (commentsPath && selected) await openComments(selected);
    else load();
  };

  const loadInsights = async (targetId?: string) => {
    setTab('insights');
    setError(null);
    try {
      const params: Record<string, string | undefined> = { refresh: '1' };
      if (targetId && insightsParam) params[insightsParam] = targetId;
      setReport(await studioApi.insights(provider, accountId, params));
    } catch (err: any) {
      setError(err.message);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        {(['content', commentsEnabled && commentsPath ? 'comments' : '', insights && capabilities?.insights !== false && capabilities?.organization !== false ? 'insights' : ''] as const)
          .filter(Boolean)
          .map((name) => (
            <Button key={name} size="sm" variant={tab === name ? 'primary' : 'outline'} onClick={() => setTab(name as any)}>
              {t(`common.${name}`)}
            </Button>
          ))}
      </div>
      {error ? <p className="text-sm text-red-600">{error}</p> : null}
      {loading && tab === 'content' ? <Spinner /> : null}
      {tab === 'content' ? (
        <div className={layout === 'grid' ? 'grid gap-3 sm:grid-cols-2 xl:grid-cols-3' : 'space-y-3'}>
          {items.map((item) => (
            <article key={item.id} className="rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
              <div className="flex gap-3">
                {item.thumbnailUrl ? <img src={item.thumbnailUrl} alt="" className="h-16 w-16 rounded-lg object-cover" /> : null}
                <div className="min-w-0 flex-1">
                  <p className="text-sm text-slate-800 dark:text-slate-100">{item.text || item.type || 'Untitled'}</p>
                  <p className="mt-1 text-xs text-slate-500">
                    {item.type || 'post'}
                    {item.metrics ? ` · ${item.metrics.views ?? item.metrics.impression_count ?? 0} views` : ''}
                    {item.metrics?.likes !== undefined ? ` · ${item.metrics.likes} likes` : ''}
                    {item.metrics?.comments !== undefined ? ` · ${item.metrics.comments} comments` : ''}
                    {item.metrics?.shares !== undefined ? ` · ${item.metrics.shares} shares` : ''}
                    {item.metrics?.score !== undefined ? ` · ${item.metrics.score} score` : ''}
                    {item.metrics?.reply_count !== undefined ? ` · ${item.metrics.reply_count} replies` : ''}
                    {item.metrics?.retweet_count !== undefined ? ` · ${item.metrics.retweet_count} reposts` : ''}
                    {item.likeCount !== undefined ? ` · ${item.likeCount} likes` : ''}
                  </p>
                  {item.permalink ? (
                    <a className="text-xs font-semibold text-indigo-600" href={item.permalink} target="_blank" rel="noreferrer">
                      {t('common.open')}
                    </a>
                  ) : null}
                </div>
              </div>
              <div className="mt-3">
                <PromotePanel provider={provider} sourceId={item.id} sourceLabel={item.text?.slice(0, 40)} />
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {editable ? (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setSelected(item);
                      setDraft(item.text || '');
                    }}
                  >
                    {t('common.editText')}
                  </Button>
                ) : null}
                {replyPath && replyTo === 'post' && !commentsPath ? (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setSelected(item);
                      setReply('');
                    }}
                  >
                    {t('common.reply')}
                  </Button>
                ) : null}
                {commentsEnabled && commentsPath ? (
                  <Button size="sm" variant="outline" onClick={() => openComments(item)}>
                    {t('common.comments')}
                  </Button>
                ) : null}
                {insights ? (
                  <Button size="sm" variant="outline" onClick={() => loadInsights(item.id)}>
                    {t('common.insights')}
                  </Button>
                ) : null}
                {itemActions ? itemActions(item) : null}
                {canDelete ? (
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={() =>
                      studioApi
                        .remove(provider, accountId, `${listPath}/${encodeURIComponent(item.id)}`)
                        .then(load)
                        .catch((err: Error) => setError(err.message))
                    }
                  >
                    {t('common.delete')}
                  </Button>
                ) : null}
              </div>
            </article>
          ))}
          {!loading && items.length === 0 ? <p className="text-sm text-slate-500">{t('common.noItems')}</p> : null}
          {nextToken ? (
            <Button size="sm" variant="outline" onClick={() => setPageToken(nextToken)}>
              {t('common.nextPage')}
            </Button>
          ) : null}
          {selected && replyPath && replyTo === 'post' && !commentsPath ? (
            <div className="flex gap-2">
              <Input value={reply} placeholder={t('postStudio.replyTo', { text: selected.text?.slice(0, 40) || t('postStudio.post') })} onChange={(event) => setReply(event.target.value)} />
              <Button onClick={() => sendReply(selected.id).catch((err: Error) => setError(err.message))}>{t('common.sendReply')}</Button>
            </div>
          ) : null}
          {selected && editable ? (
            <div className="space-y-2 rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
              <Input label={t('common.editText')} value={draft} onChange={(event) => setDraft(event.target.value)} />
              <Button
                size="sm"
                onClick={() =>
                  studioApi
                    .patch(provider, accountId, `${listPath}/${encodeURIComponent(selected.id)}`, { message: draft, caption: draft })
                    .then(load)
                    .catch((err: Error) => setError(err.message))
                }
              >
                {t('common.save')}
              </Button>
            </div>
          ) : null}
        </div>
      ) : null}
      {tab === 'comments' ? (
        <div className="space-y-3">
          {!selected ? <p className="text-sm text-slate-500">{t('common.openComments')}</p> : null}
          {comments.map((comment) => (
            <article key={comment.id} className="rounded-xl border border-slate-200 p-3 text-sm dark:border-slate-800">
              <p className="font-medium">{comment.author}</p>
              <p className="mt-1 text-slate-600 dark:text-slate-300">{comment.text}</p>
              <div className="mt-2 flex gap-2">
                {hidePath ? (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      studioApi
                        .post(provider, accountId, hidePath(encodeURIComponent(comment.id)), { hidden: !comment.hidden })
                        .then(() => openComments(selected))
                        .catch((err: Error) => setError(err.message))
                    }
                  >
                    {comment.hidden ? t('common.unhide') : t('common.hide')}
                  </Button>
                ) : null}
                {replyPath && replyTo === 'comment' ? (
                  <Button size="sm" variant="secondary" onClick={() => sendReply(comment.id).catch((err: Error) => setError(err.message))}>
                    {t('common.reply')}
                  </Button>
                ) : null}
                {deleteCommentPath ? (
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={() =>
                      studioApi
                        .remove(provider, accountId, deleteCommentPath(encodeURIComponent(comment.id)))
                        .then(() => openComments(selected))
                        .catch((err: Error) => setError(err.message))
                    }
                  >
                    {t('common.delete')}
                  </Button>
                ) : null}
              </div>
            </article>
          ))}
          {replyPath && selected ? (
            <Input value={reply} placeholder={replyTo === 'comment' ? t('common.replyHint') : t('common.replyPlaceholder')} onChange={(event) => setReply(event.target.value)} />
          ) : null}
          {replyPath && selected && replyTo === 'post' ? (
            <Button onClick={() => sendReply(selected.id).catch((err: Error) => setError(err.message))}>{t('common.reply')}</Button>
          ) : null}
        </div>
      ) : null}
      {tab === 'insights' ? (
        <div className="space-y-3">
          <Button size="sm" variant="outline" onClick={() => loadInsights()}>
            {t('common.accountInsights')}
          </Button>
          <pre className="overflow-x-auto rounded-xl bg-slate-50 p-4 text-xs dark:bg-slate-900">
            {report ? JSON.stringify(report.rows || report, null, 2) : t('common.insightsEmpty')}
          </pre>
        </div>
      ) : null}
    </div>
  );
}
