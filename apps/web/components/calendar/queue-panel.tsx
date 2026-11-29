'use client';

import { T } from '@/components/i18n/t';
import * as React from 'react';
import { Button } from '@voxera/ui';
import { useTenantStore } from '../../lib/tenant/tenant-store';
import { workspacesApi } from '../../lib/api/workspaces';
import { publicationsApi } from '../../lib/api/publications';
import { usePublications } from '../../lib/query/hooks/use-publications';
import { useWorkspaceSocialConnections } from '../../lib/query/hooks/use-social';
import { approvalsApi } from '../../lib/api/approvals';
import { EMPTY_LIST } from '@/lib/query/empty';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function QueuePanel() {
  const workspace = useTenantStore((state) => state.activeWorkspace);
  const workspaceId = workspace?._id || '';
  const { data: publications = EMPTY_LIST } = usePublications();
  const { data: connections = EMPTY_LIST } = useWorkspaceSocialConnections();
  const [slots, setSlots] = React.useState<Array<{ weekday: number; time: string; paused?: boolean }>>(
    workspace?.settings?.queueSlots || []
  );
  const [feeds, setFeeds] = React.useState<
    Array<{ url: string; socialProviderAccountId: string; paused?: boolean }>
  >(workspace?.settings?.rssFeeds || []);
  const [feedUrl, setFeedUrl] = React.useState('');
  const [feedAccountId, setFeedAccountId] = React.useState('');
  const [weekday, setWeekday] = React.useState(1);
  const [time, setTime] = React.useState('09:00');
  const [message, setMessage] = React.useState<string | null>(null);
  const waiting = publications.filter((item) =>
    ['valid', 'approved', 'ready'].includes(item.status)
  );

  React.useEffect(() => {
    setSlots(workspace?.settings?.queueSlots || []);
    setFeeds(workspace?.settings?.rssFeeds || []);
  }, [workspace?._id, workspace?.settings?.queueSlots, workspace?.settings?.rssFeeds]);

  return (
    <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
      <div>
        <h2 className="text-sm font-semibold text-slate-900 dark:text-white"><T k="ui.calendarQueuePanel.queue" /></h2>
        <p className="mt-1 text-xs text-slate-500">
          <T k="ui.calendarQueuePanel.aSlotWhoseTimeHas" />
        </p>
      </div>
      <div className="flex flex-wrap items-end gap-2">
        <label className="text-xs text-slate-500">
          <T k="ui.calendarQueuePanel.day" />
          <select
            value={weekday}
            onChange={(event) => setWeekday(Number(event.target.value))}
            className="mt-1 block rounded-lg border border-slate-200 bg-transparent px-2 py-1.5 text-sm dark:border-slate-700"
          >
            {DAYS.map((day, index) => (
              <option key={day} value={index}>
                {day}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs text-slate-500">
          <T k="ui.calendarQueuePanel.time" />
          <input
            type="time"
            value={time}
            onChange={(event) => setTime(event.target.value)}
            className="mt-1 block rounded-lg border border-slate-200 bg-transparent px-2 py-1.5 text-sm dark:border-slate-700"
          />
        </label>
        <Button
          size="sm"
          variant="outline"
          type="button"
          onClick={() => {
            if (!time) return;
            setSlots((current) => [...current, { weekday, time }]);
          }}
        >
          <T k="ui.calendarQueuePanel.addSlot" />
        </Button>
        <Button
          size="sm"
          type="button"
          disabled={!workspaceId}
          onClick={async () => {
            setMessage(null);
            try {
              await workspacesApi.update(workspaceId, { settings: { queueSlots: slots, rssFeeds: feeds } });
              setMessage('Slots and feeds saved.');
            } catch (err: any) {
              setMessage(err.message || 'The slots could not be saved.');
            }
          }}
        >
          <T k="ui.calendarQueuePanel.saveSlots" />
        </Button>
      </div>
      <ul className="flex flex-wrap gap-2 text-xs text-slate-600 dark:text-slate-300">
        {slots.length === 0 ? <li><T k="ui.calendarQueuePanel.noSlotsYet" /></li> : null}
        {slots.map((slot, index) => (
          <li key={`${slot.weekday}-${slot.time}-${index}`} className="rounded-lg border border-slate-200 px-2 py-1 dark:border-slate-700">
            {DAYS[slot.weekday]} {slot.time}
            {slot.paused ? ' · paused' : ''}
            <button
              type="button"
              className="ml-2 text-slate-400"
              onClick={() =>
                setSlots((current) =>
                  current.map((item, itemIndex) =>
                    itemIndex === index ? { ...item, paused: !item.paused } : item
                  )
                )
              }
            >
              {slot.paused ? 'Resume' : 'Pause'}
            </button>
            <button
              type="button"
              className="ml-2 text-slate-400"
              onClick={() => setSlots((current) => current.filter((_, item) => item !== index))}
            >
              <T k="common.remove" />
            </button>
          </li>
        ))}
      </ul>
      <div className="space-y-2 border-t border-slate-200 pt-3 dark:border-slate-800">
        <p className="text-xs text-slate-500"><T k="ui.calendarQueuePanel.aNewFeedItemBecomes" /></p>
        <div className="flex flex-wrap items-end gap-2">
          <label className="text-xs text-slate-500">
            <T k="ui.calendarQueuePanel.feedUrl" />
            <input
              value={feedUrl}
              onChange={(event) => setFeedUrl(event.target.value)}
              placeholder="https://example.com/feed"
              className="mt-1 block rounded-lg border border-slate-200 bg-transparent px-2 py-1.5 text-sm dark:border-slate-700"
            />
          </label>
          <label className="text-xs text-slate-500">
            <T k="common.account" />
            <select
              value={feedAccountId}
              onChange={(event) => setFeedAccountId(event.target.value)}
              className="mt-1 block rounded-lg border border-slate-200 bg-transparent px-2 py-1.5 text-sm dark:border-slate-700"
            >
              <option value=""><T k="ui.calendarQueuePanel.chooseAnAccount" /></option>
              {connections.map((connection) => (
                <option key={connection.account._id} value={connection.account._id}>
                  {connection.account.displayName || connection.account.username || connection.account.provider}
                </option>
              ))}
            </select>
          </label>
          <Button
            size="sm"
            variant="outline"
            type="button"
            disabled={feeds.length >= 5}
            onClick={() => {
              if (!feedUrl.trim() || !feedAccountId) {
                setMessage('A feed needs a URL and an account.');
                return;
              }
              setFeeds((current) => [...current, { url: feedUrl.trim(), socialProviderAccountId: feedAccountId }]);
              setFeedUrl('');
            }}
          >
            <T k="ui.calendarQueuePanel.addFeed" />
          </Button>
        </div>
        <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
          {feeds.length === 0 ? <li><T k="ui.calendarQueuePanel.noFeedsYet" /></li> : null}
          {feeds.map((feed, index) => (
            <li key={`${feed.url}-${index}`} className="flex items-center justify-between gap-2">
              <span className="truncate">{feed.paused ? `${feed.url} · paused` : feed.url}</span>
              <span className="flex shrink-0 gap-2">
                <button
                  type="button"
                  className="text-slate-400"
                  onClick={() =>
                    setFeeds((current) =>
                      current.map((item, itemIndex) =>
                        itemIndex === index ? { ...item, paused: !item.paused } : item
                      )
                    )
                  }
                >
                  {feed.paused ? 'Resume' : 'Pause'}
                </button>
                <button type="button" className="text-slate-400" onClick={() => setFeeds((current) => current.filter((_, item) => item !== index))}>
                  <T k="common.remove" />
                </button>
              </span>
            </li>
          ))}
        </ul>
      </div>
      <ul className="space-y-2">
        {waiting.length === 0 ? <li className="text-xs text-slate-500"><T k="ui.calendarQueuePanel.noUnscheduledPostsAreWaiting" /></li> : null}
        {waiting.slice(0, 8).map((item) => (
          <li key={item._id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span className="text-slate-700 dark:text-slate-200">{item.content?.text?.slice(0, 80) || item.provider}</span>
            <span className="flex gap-2">
              <Button
                size="sm"
                variant="outline"
                type="button"
                onClick={async () => {
                  setMessage(null);
                  try {
                    const workflows = await approvalsApi.listWorkflows().catch(() => []);
                    await approvalsApi.requestReview(item.contentItemId, workflows[0]?._id);
                    setMessage('Sent for review.');
                  } catch (err: any) {
                    setMessage(err.message || 'The post could not be sent for review.');
                  }
                }}
              >
                <T k="ui.calendarQueuePanel.sendForReview" />
              </Button>
              <Button
                size="sm"
                variant="outline"
                type="button"
                onClick={() =>
                  publicationsApi
                    .copyDraft({
                      socialProviderAccountId: item.socialProviderAccountId,
                      targetType: item.targetType,
                      provider: item.provider,
                      content: item.content,
                      mediaAssetIds: item.mediaAssetIds,
                    })
                    .then(() => setMessage('Copied. The new post is waiting.'))
                    .catch((err) => setMessage(err.message || 'The post could not be copied.'))
                }
              >
                <T k="ui.influencers.copy" />
              </Button>
              <Button
                size="sm"
                variant="outline"
                type="button"
                onClick={() =>
                  publicationsApi
                    .update(item._id, { publicationMetadata: { queue: 'evergreen', repeatDays: null } })
                    .then(() => setMessage('Marked evergreen.'))
                    .catch((err) => setMessage(err.message || 'Could not mark this post.'))
                }
              >
                <T k="ui.calendarQueuePanel.evergreen" />
              </Button>
              <Button
                size="sm"
                variant="outline"
                type="button"
                onClick={() =>
                  publicationsApi
                    .update(item._id, { publicationMetadata: { queue: 'recurring', repeatDays: 7 } })
                    .then(() => setMessage('Repeats every 7 days after it goes live.'))
                    .catch((err) => setMessage(err.message || 'Could not mark this post.'))
                }
              >
                <T k="ui.calendarQueuePanel.every7Days" />
              </Button>
            </span>
          </li>
        ))}
      </ul>
      {message ? <p className="text-xs text-slate-500">{message}</p> : null}
    </section>
  );
}
