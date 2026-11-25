'use client';

import * as React from 'react';
import { useYoutubeStudio } from '../../../../components/youtube/studio-context';
import { fileToBase64, youtubeApi } from '../../../../lib/api/youtube';
import { Button, Input, Spinner } from '@voxera/ui';

export default function YoutubeCaptionsPage() {
  const { accountId } = useYoutubeStudio();
  const [videoId, setVideoId] = React.useState('');
  const [language, setLanguage] = React.useState('en');
  const [name, setName] = React.useState('English');
  const [tracks, setTracks] = React.useState<any[]>([]);
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);

  const load = async (id = videoId) => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      setTracks(await youtubeApi.listCaptions(accountId, id));
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-4">
        <Input label="Video id" value={videoId} onChange={(event) => setVideoId(event.target.value)} />
        <Input label="Language" value={language} onChange={(event) => setLanguage(event.target.value)} />
        <Input label="Track name" value={name} onChange={(event) => setName(event.target.value)} />
        <Button className="mt-6" variant="outline" onClick={() => load()}>
          Load tracks
        </Button>
      </div>
      <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500">
        Upload caption file
        <input
          className="mt-1 block text-sm"
          type="file"
          accept=".srt,.vtt,.sbv,text/plain"
          onChange={async (event) => {
            const file = event.target.files?.[0];
            if (!file || !videoId) return;
            const encoded = await fileToBase64(file);
            try {
              await youtubeApi.insertCaption(accountId, videoId, { language, name, ...encoded });
              await load();
            } catch (err: any) {
              setError(err.message);
            }
          }}
        />
      </label>
      {error ? <p className="text-sm text-red-600">{error}</p> : null}
      {loading ? <Spinner /> : null}
      <ul className="space-y-2">
        {tracks.map((track) => (
          <li key={track.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-800">
            <span>
              {track.name} · {track.language} · {track.trackKind}
            </span>
            <span className="flex gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={async () => {
                  const downloaded = await youtubeApi.downloadCaption(accountId, track.id);
                  const blob = new Blob([downloaded.content], { type: 'text/plain' });
                  const url = URL.createObjectURL(blob);
                  const anchor = document.createElement('a');
                  anchor.href = url;
                  anchor.download = `${track.language}.srt`;
                  anchor.click();
                  URL.revokeObjectURL(url);
                }}
              >
                Download
              </Button>
              <label className="inline-flex cursor-pointer items-center rounded-xl border border-slate-200 px-3 text-xs font-semibold dark:border-slate-700">
                Replace
                <input
                  className="hidden"
                  type="file"
                  onChange={async (event) => {
                    const file = event.target.files?.[0];
                    if (!file) return;
                    const encoded = await fileToBase64(file);
                    await youtubeApi.updateCaption(accountId, track.id, encoded);
                    await load();
                  }}
                />
              </label>
              <Button size="sm" variant="danger" onClick={() => youtubeApi.deleteCaption(accountId, track.id).then(() => load())}>
                Delete
              </Button>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
