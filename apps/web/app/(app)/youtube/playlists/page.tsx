'use client';

import * as React from 'react';
import { useYoutubeStudio } from '../../../../components/youtube/studio-context';
import { youtubeApi } from '../../../../lib/api/youtube';
import { Button, Input, Select, Spinner } from '@voxera/ui';

export default function YoutubePlaylistsPage() {
  const { accountId } = useYoutubeStudio();
  const [playlists, setPlaylists] = React.useState<any[]>([]);
  const [selectedId, setSelectedId] = React.useState('');
  const [items, setItems] = React.useState<any[]>([]);
  const [title, setTitle] = React.useState('');
  const [description, setDescription] = React.useState('');
  const [privacy, setPrivacy] = React.useState('private');
  const [videoId, setVideoId] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(true);

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const data = await youtubeApi.listPlaylists(accountId);
      setPlaylists(data.playlists || []);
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

  React.useEffect(() => {
    if (!selectedId) {
      setItems([]);
      return;
    }
    youtubeApi.listPlaylistItems(accountId, selectedId).then((data) => setItems(data.items || [])).catch((err: Error) => setError(err.message));
  }, [accountId, selectedId]);

  const selected = playlists.find((playlist) => playlist.id === selectedId);

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="space-y-3">
        <h2 className="font-semibold text-slate-900 dark:text-white">Playlists</h2>
        {error ? <p className="text-sm text-red-600">{error}</p> : null}
        {loading ? <Spinner /> : null}
        <div className="space-y-2">
          {playlists.map((playlist) => (
            <button
              key={playlist.id}
              type="button"
              onClick={() => setSelectedId(playlist.id)}
              className={`w-full rounded-xl border px-3 py-2 text-left text-sm ${
                selectedId === playlist.id ? 'border-red-400 bg-red-50 dark:bg-red-950/30' : 'border-slate-200 dark:border-slate-800'
              }`}
            >
              <span className="font-medium">{playlist.title}</span>
              <span className="ml-2 text-xs text-slate-500">
                {playlist.privacyStatus} · {playlist.itemCount} videos
              </span>
            </button>
          ))}
        </div>
        <Input label="New playlist title" value={title} onChange={(event) => setTitle(event.target.value)} />
        <Input label="Description" value={description} onChange={(event) => setDescription(event.target.value)} />
        <Select
          label="Privacy"
          value={privacy}
          options={[
            { value: 'public', label: 'Public' },
            { value: 'unlisted', label: 'Unlisted' },
            { value: 'private', label: 'Private' },
          ]}
          onChange={(event) => setPrivacy(event.target.value)}
        />
        <Button
          onClick={async () => {
            await youtubeApi.createPlaylist(accountId, { title, description, privacyStatus: privacy });
            setTitle('');
            setDescription('');
            await load();
          }}
          disabled={!title.trim()}
        >
          Create playlist
        </Button>
      </div>
      {selected ? (
        <div className="space-y-3">
          <Input
            label="Rename"
            value={selected.title}
            onChange={(event) =>
              setPlaylists((current) =>
                current.map((playlist) => (playlist.id === selected.id ? { ...playlist, title: event.target.value } : playlist))
              )
            }
          />
          <div className="flex gap-2">
            <Button
              size="sm"
              onClick={async () => {
                await youtubeApi.updatePlaylist(accountId, selected.id, {
                  title: selected.title,
                  description: selected.description,
                  privacyStatus: selected.privacyStatus,
                });
                await load();
              }}
            >
              Save
            </Button>
            <Button
              size="sm"
              variant="danger"
              onClick={async () => {
                await youtubeApi.deletePlaylist(accountId, selected.id);
                setSelectedId('');
                await load();
              }}
            >
              Delete
            </Button>
          </div>
          <div className="flex gap-2">
            <Input label="Add video id" value={videoId} onChange={(event) => setVideoId(event.target.value)} />
            <Button
              className="mt-6"
              size="sm"
              onClick={async () => {
                await youtubeApi.addPlaylistItem(accountId, selected.id, { videoId });
                setVideoId('');
                const data = await youtubeApi.listPlaylistItems(accountId, selected.id);
                setItems(data.items || []);
              }}
            >
              Add
            </Button>
          </div>
          <ol className="space-y-2">
            {items.map((item, index) => (
              <li key={item.id} className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-800">
                <span className="truncate">{item.title || item.videoId}</span>
                <span className="flex gap-1">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={index === 0}
                    onClick={async () => {
                      await youtubeApi.movePlaylistItem(accountId, item.id, {
                        playlistId: selected.id,
                        videoId: item.videoId,
                        position: Math.max(item.position - 1, 0),
                      });
                      const data = await youtubeApi.listPlaylistItems(accountId, selected.id);
                      setItems(data.items || []);
                    }}
                  >
                    Up
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={async () => {
                      await youtubeApi.movePlaylistItem(accountId, item.id, {
                        playlistId: selected.id,
                        videoId: item.videoId,
                        position: item.position + 1,
                      });
                      const data = await youtubeApi.listPlaylistItems(accountId, selected.id);
                      setItems(data.items || []);
                    }}
                  >
                    Down
                  </Button>
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={async () => {
                      await youtubeApi.deletePlaylistItem(accountId, item.id);
                      const data = await youtubeApi.listPlaylistItems(accountId, selected.id);
                      setItems(data.items || []);
                    }}
                  >
                    Remove
                  </Button>
                </span>
              </li>
            ))}
          </ol>
        </div>
      ) : null}
    </div>
  );
}
