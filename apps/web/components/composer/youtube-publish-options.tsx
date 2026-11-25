'use client';

import * as React from 'react';
import { Input, Select } from '@voxera/ui';
import { youtubeApi } from '../../lib/api/youtube';

export interface YoutubePublishOptionsValue {
  privacyStatus: string;
  categoryId: string;
  madeForKids: boolean;
  playlistId: string;
  publishAt: string;
  defaultLanguage: string;
}

export function YoutubePublishOptions({
  accountId,
  value,
  onChange,
}: {
  accountId: string;
  value: YoutubePublishOptionsValue;
  onChange: (next: YoutubePublishOptionsValue) => void;
}) {
  const [categories, setCategories] = React.useState<Array<{ id: string; title: string }>>([]);
  const [playlists, setPlaylists] = React.useState<Array<{ id: string; title: string }>>([]);

  React.useEffect(() => {
    if (!accountId) return;
    let active = true;
    Promise.all([
      youtubeApi.categories(accountId).catch(() => []),
      youtubeApi.listPlaylists(accountId).catch(() => ({ playlists: [] })),
    ]).then(([nextCategories, nextPlaylists]) => {
      if (!active) return;
      setCategories(nextCategories);
      setPlaylists(nextPlaylists.playlists || []);
    });
    return () => {
      active = false;
    };
  }, [accountId]);

  return (
    <div className="mt-4 space-y-3 rounded-2xl border border-red-200 bg-red-50/40 p-4 dark:border-red-900/40 dark:bg-red-950/20">
      <p className="text-sm font-semibold text-slate-900 dark:text-white">YouTube publish options</p>
      <p className="text-xs text-slate-500">The post title is used as the video title. These settings are sent with the upload.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <Select
          label="Privacy"
          value={value.privacyStatus}
          options={[
            { value: 'private', label: 'Private' },
            { value: 'unlisted', label: 'Unlisted' },
            { value: 'public', label: 'Public' },
          ]}
          onChange={(event) => onChange({ ...value, privacyStatus: event.target.value })}
        />
        <Select
          label="Category"
          value={value.categoryId}
          options={[
            { value: '', label: 'YouTube default' },
            ...categories.map((category) => ({ value: category.id, label: category.title })),
          ]}
          onChange={(event) => onChange({ ...value, categoryId: event.target.value })}
        />
        <Select
          label="Playlist"
          value={value.playlistId}
          options={[{ value: '', label: 'None' }, ...playlists.map((playlist) => ({ value: playlist.id, label: playlist.title }))]}
          onChange={(event) => onChange({ ...value, playlistId: event.target.value })}
        />
        <Input
          label="Language"
          value={value.defaultLanguage}
          placeholder="en"
          onChange={(event) => onChange({ ...value, defaultLanguage: event.target.value })}
        />
        <Input
          label="Make public on YouTube at"
          type="datetime-local"
          value={value.publishAt}
          onChange={(event) => onChange({ ...value, publishAt: event.target.value, privacyStatus: event.target.value ? 'private' : value.privacyStatus })}
        />
      </div>
      <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200">
        <input
          type="checkbox"
          checked={value.madeForKids}
          onChange={(event) => onChange({ ...value, madeForKids: event.target.checked })}
        />
        Made for kids
      </label>
    </div>
  );
}
