'use client';

import { T } from '@/components/i18n/t';
import { useI18n } from '@/lib/i18n/provider';
import * as React from 'react';
import { useYoutubeStudio } from '../../../../components/youtube/studio-context';
import { fileToBase64, youtubeApi } from '../../../../lib/api/youtube';
import { Button, Input, Select, Textarea, Spinner } from '@voxera/ui';

export default function YoutubeCustomizationPage() {
  const { t } = useI18n();
  const { accountId } = useYoutubeStudio();
  const [branding, setBranding] = React.useState<any>(null);
  const [sections, setSections] = React.useState<any[]>([]);
  const [sectionType, setSectionType] = React.useState('recentUploads');
  const [sectionTitle, setSectionTitle] = React.useState('');
  const [playlistId, setPlaylistId] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    try {
      const [channel, nextSections] = await Promise.all([
        youtubeApi.getChannel(accountId),
        youtubeApi.listSections(accountId),
      ]);
      setBranding(channel.branding || {});
      setSections(nextSections);
      setError(null);
    } catch (err: any) {
      setError(err.message);
    }
  }, [accountId]);

  React.useEffect(() => {
    load();
  }, [load]);

  if (!branding && !error) return <Spinner />;

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="space-y-3">
        <h2 className="font-semibold text-slate-900 dark:text-white"><T k="ui.youtubeCustomization.branding" /></h2>
        {error ? <p className="text-sm text-red-600">{error}</p> : null}
        <Textarea
          label={t('ui.pinterest.description')}
          rows={5}
          value={branding?.description || ''}
          onChange={(event) => setBranding({ ...branding, description: event.target.value })}
        />
        <Input
          label={t('ui.youtubeCustomization.keywords')}
          value={branding?.keywords || ''}
          onChange={(event) => setBranding({ ...branding, keywords: event.target.value })}
        />
        <Input
          label={t('adsPage.country')}
          value={branding?.country || ''}
          onChange={(event) => setBranding({ ...branding, country: event.target.value })}
        />
        <Input
          label={t('ui.youtubeCustomization.unsubscribedTrailerVideoId')}
          value={branding?.unsubscribedTrailer || ''}
          onChange={(event) => setBranding({ ...branding, unsubscribedTrailer: event.target.value })}
        />
        <Select
          label={t('ui.youtubeCustomization.defaultCommentModeration')}
          value={String(branding?.moderateComments ?? '')}
          options={[
            { value: '', label: 'Unchanged' },
            { value: 'true', label: 'Hold potentially inappropriate comments' },
            { value: 'false', label: 'Do not hold' },
          ]}
          onChange={(event) =>
            setBranding({
              ...branding,
              moderateComments: event.target.value === '' ? undefined : event.target.value === 'true',
            })
          }
        />
        <Button
          onClick={async () => {
            try {
              await youtubeApi.updateChannel(accountId, branding);
              await load();
            } catch (err: any) {
              setError(err.message);
            }
          }}
        >
          <T k="ui.youtubeCustomization.saveBranding" />
        </Button>
        <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500">
          <T k="ui.youtubeCustomization.channelBanner" />
          <input
            className="mt-1 block text-sm"
            type="file"
            accept="image/jpeg,image/png"
            onChange={async (event) => {
              const file = event.target.files?.[0];
              if (!file) return;
              try {
                await youtubeApi.uploadBanner(accountId, await fileToBase64(file));
              } catch (err: any) {
                setError(err.message);
              }
            }}
          />
        </label>
        <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500">
          <T k="ui.youtubeCustomization.watermark" />
          <input
            className="mt-1 block text-sm"
            type="file"
            accept="image/png,image/jpeg"
            onChange={async (event) => {
              const file = event.target.files?.[0];
              if (!file) return;
              try {
                await youtubeApi.setWatermark(accountId, await fileToBase64(file));
              } catch (err: any) {
                setError(err.message);
              }
            }}
          />
        </label>
        <Button variant="outline" onClick={() => youtubeApi.unsetWatermark(accountId).catch((err: Error) => setError(err.message))}>
          <T k="ui.youtubeCustomization.removeWatermark" />
        </Button>
      </div>
      <div className="space-y-3">
        <h2 className="font-semibold text-slate-900 dark:text-white"><T k="ui.youtubeCustomization.channelSections" /></h2>
        <ul className="space-y-2">
          {sections.map((section) => (
            <li key={section.id} className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-800">
              <span>
                {section.title || section.type} · {section.type}
              </span>
              <Button size="sm" variant="danger" onClick={() => youtubeApi.deleteSection(accountId, section.id).then(load)}>
                <T k="common.delete" />
              </Button>
            </li>
          ))}
        </ul>
        <Select
          label={t('ui.youtubeCustomization.sectionType')}
          value={sectionType}
          options={[
            { value: 'recentUploads', label: 'Recent uploads' },
            { value: 'popularUploads', label: 'Popular uploads' },
            { value: 'allPlaylists', label: 'All playlists' },
            { value: 'singlePlaylist', label: 'Single playlist' },
            { value: 'multiplePlaylists', label: 'Multiple playlists' },
          ]}
          onChange={(event) => setSectionType(event.target.value)}
        />
        <Input label={t('ui.advocacy.title')} value={sectionTitle} onChange={(event) => setSectionTitle(event.target.value)} />
        <Input label={t('ui.youtubeCustomization.playlistId')} value={playlistId} onChange={(event) => setPlaylistId(event.target.value)} />
        <Button
          onClick={async () => {
            try {
              await youtubeApi.insertSection(accountId, {
                type: sectionType,
                title: sectionTitle || undefined,
                playlistIds: playlistId ? playlistId.split(',').map((id) => id.trim()) : undefined,
              });
              setSectionTitle('');
              await load();
            } catch (err: any) {
              setError(err.message);
            }
          }}
        >
          <T k="ui.youtubeCustomization.addSection" />
        </Button>
      </div>
    </div>
  );
}
