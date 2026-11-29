'use client';

import { T } from '@/components/i18n/t';
import { useI18n } from '@/lib/i18n/provider';
import * as React from 'react';
import { useYoutubeStudio } from '../../../../components/youtube/studio-context';
import { youtubeApi } from '../../../../lib/api/youtube';
import { Button, Input, Textarea, Spinner } from '@voxera/ui';

export default function YoutubeLivePage() {
  const { t } = useI18n();
  const { accountId } = useYoutubeStudio();
  const [broadcasts, setBroadcasts] = React.useState<any[]>([]);
  const [title, setTitle] = React.useState('');
  const [description, setDescription] = React.useState('');
  const [start, setStart] = React.useState('');
  const [ingest, setIngest] = React.useState<any>(null);
  const [chatId, setChatId] = React.useState('');
  const [messages, setMessages] = React.useState<any[]>([]);
  const [chatText, setChatText] = React.useState('');
  const [channelId, setChannelId] = React.useState('');
  const [bans, setBans] = React.useState<any[]>([]);
  const [moderators, setModerators] = React.useState<any[]>([]);
  const [superChats, setSuperChats] = React.useState<any[]>([]);
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(true);

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const [nextBroadcasts, chats] = await Promise.all([
        youtubeApi.listBroadcasts(accountId),
        youtubeApi.listSuperChats(accountId).catch(() => []),
      ]);
      setBroadcasts(nextBroadcasts);
      setSuperChats(chats);
      setError(null);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [accountId]);

  React.useEffect(() => {
    load();
  }, [load]);

  const refreshChat = async (id = chatId) => {
    if (!id) return;
    const [chat, nextBans, nextMods] = await Promise.all([
      youtubeApi.listChat(accountId, id),
      youtubeApi.listBans(accountId, id),
      youtubeApi.listModerators(accountId, id),
    ]);
    setMessages(chat.items || []);
    setBans(nextBans);
    setModerators(nextMods);
  };

  return (
    <div className="space-y-6">
      {error ? <p className="text-sm text-red-600">{error}</p> : null}
      {loading ? <Spinner /> : null}
      <div className="grid gap-3 sm:grid-cols-2">
        <Input label={t('ui.youtubeLive.broadcastTitle')} value={title} onChange={(event) => setTitle(event.target.value)} />
        <Input label={t('ui.youtubeLive.startTime')} type="datetime-local" value={start} onChange={(event) => setStart(event.target.value)} />
        <Textarea label={t('ui.pinterest.description')} value={description} onChange={(event) => setDescription(event.target.value)} />
      </div>
      <Button
        disabled={!title || !start}
        onClick={async () => {
          try {
            const created = await youtubeApi.createBroadcast(accountId, {
              title,
              description,
              scheduledStartTime: new Date(start).toISOString(),
            });
            setIngest(created);
            if (created.liveChatId) setChatId(created.liveChatId);
            await load();
          } catch (err: any) {
            setError(err.message);
          }
        }}
      >
        <T k="ui.youtubeLive.createBroadcastAndStream" />
      </Button>
      {ingest ? (
        <div className="rounded-2xl border border-slate-200 p-4 text-sm dark:border-slate-800">
          <p><T k="ui.youtubeLive.rtmpUrl" />{' '}{ingest.ingestionAddress || 'Unavailable until YouTube returns an ingest address'}</p>
          <p><T k="ui.youtubeLive.streamKey" />{' '}{ingest.streamName || 'Unavailable'}</p>
        </div>
      ) : null}
      <ul className="space-y-2">
        {broadcasts.map((broadcast) => (
          <li key={broadcast.id} className="rounded-xl border border-slate-200 p-3 text-sm dark:border-slate-800">
            <p className="font-medium"><T k={broadcast.snippet?.title} /></p>
            <p className="text-xs text-slate-500">
              {broadcast.status?.lifeCycleStatus} · {broadcast.id}
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {['testing', 'live', 'complete'].map((status) => (
                <Button
                  key={status}
                  size="sm"
                  variant="outline"
                  onClick={() => youtubeApi.transitionBroadcast(accountId, broadcast.id, status).then(load).catch((err: Error) => setError(err.message))}
                >
                  {status}
                </Button>
              ))}
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  const id = broadcast.snippet?.liveChatId;
                  if (id) {
                    setChatId(id);
                    refreshChat(id).catch((err: Error) => setError(err.message));
                  }
                }}
              >
                <T k="ui.youtubeLive.openChat" />
              </Button>
              <Button size="sm" variant="danger" onClick={() => youtubeApi.deleteBroadcast(accountId, broadcast.id).then(load)}>
                <T k="common.delete" />
              </Button>
            </div>
          </li>
        ))}
      </ul>
      {chatId ? (
        <div className="space-y-3">
          <h2 className="font-semibold"><T k="ui.youtubeLive.liveChat" />{' '}{chatId}</h2>
          <div className="max-h-64 space-y-2 overflow-y-auto rounded-xl border border-slate-200 p-3 dark:border-slate-800">
            {messages.map((message) => (
              <p key={message.id} className="text-sm">
                <span className="font-medium">{message.authorDetails?.displayName}: </span>
                {message.snippet?.displayMessage || message.snippet?.textMessageDetails?.messageText}
                <button
                  className="ml-2 text-xs text-red-600"
                  onClick={() => youtubeApi.deleteChatMessage(accountId, message.id).then(() => refreshChat())}
                >
                  <T k="ui.youtubeLive.delete" />
                </button>
              </p>
            ))}
          </div>
          <div className="flex gap-2">
            <Input value={chatText} onChange={(event) => setChatText(event.target.value)} placeholder={t('bot.text')} />
            <Button
              onClick={() =>
                youtubeApi.sendChat(accountId, chatId, chatText).then(() => {
                  setChatText('');
                  return refreshChat();
                })
              }
            >
              <T k="ui.googleBusiness.send" />
            </Button>
          </div>
          <div className="flex gap-2">
            <Input label={t('ui.youtubeLive.channelId')} value={channelId} onChange={(event) => setChannelId(event.target.value)} />
            <Button className="mt-6" size="sm" variant="danger" onClick={() => youtubeApi.banUser(accountId, chatId, channelId).then(() => refreshChat())}>
              <T k="ui.youtubeLive.ban" />
            </Button>
            <Button className="mt-6" size="sm" onClick={() => youtubeApi.addModerator(accountId, chatId, channelId).then(() => refreshChat())}>
              <T k="ui.youtubeLive.moderate" />
            </Button>
          </div>
          <p className="text-xs text-slate-500"><T k="ui.youtubeLive.bans" />{' '}{bans.length} · Moderators: {moderators.length}</p>
          <div className="flex flex-wrap gap-2">
            {bans.map((ban) => (
              <Button key={ban.id} size="sm" variant="outline" onClick={() => youtubeApi.deleteBan(accountId, ban.id).then(() => refreshChat())}>
                <T k="ui.youtubeLive.unban" />{' '}{ban.snippet?.bannedUserDetails?.channelId}
              </Button>
            ))}
            {moderators.map((moderator) => (
              <Button
                key={moderator.id}
                size="sm"
                variant="outline"
                onClick={() => youtubeApi.deleteModerator(accountId, moderator.id).then(() => refreshChat())}
              >
                <T k="ui.youtubeLive.removeMod" />{' '}{moderator.snippet?.moderatorDetails?.displayName || moderator.id}
              </Button>
            ))}
          </div>
        </div>
      ) : null}
      {superChats.length ? (
        <div>
          <h2 className="font-semibold"><T k="ui.youtubeLive.superChats" /></h2>
          <ul className="mt-2 space-y-1 text-sm">
            {superChats.map((event) => (
              <li key={event.id}>
                {event.snippet?.supporterDetails?.displayName}: {event.snippet?.amountDisplayString} — {event.snippet?.commentText}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
