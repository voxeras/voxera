'use client';

import { T } from '@/components/i18n/t';
import { useI18n } from '@/lib/i18n/provider';
import * as React from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useYoutubeStudio } from '../../../../../components/youtube/studio-context';
import { fileToBase64, youtubeApi } from '../../../../../lib/api/youtube';
import { Button, Input, Select, Textarea, Spinner } from '@voxera/ui';
import { PromotePanel } from '../../../../../components/ads/promote-panel';
import { confirmAction } from '@/lib/feedback/notify';

export default function YoutubeVideoPage() {
  const { t } = useI18n();
  const { videoId } = useParams<{ videoId: string }>();
  const router = useRouter();
  const { accountId } = useYoutubeStudio();
  const [video, setVideo] = React.useState<any>(null);
  const [categories, setCategories] = React.useState<Array<{ id: string; title: string }>>([]);
  const [languages, setLanguages] = React.useState<Array<{ id: string; name: string }>>([]);
  const [error, setError] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [locale, setLocale] = React.useState('');
  const [localeTitle, setLocaleTitle] = React.useState('');
  const [localeDescription, setLocaleDescription] = React.useState('');

  React.useEffect(() => {
    let active = true;
    Promise.all([
      youtubeApi.getVideo(accountId, videoId),
      youtubeApi.categories(accountId),
      youtubeApi.languages(accountId),
    ])
      .then(([next, cats, langs]) => {
        if (!active) return;
        setVideo(next);
        setCategories(cats);
        setLanguages(langs);
      })
      .catch((err: Error) => {
        if (active) setError(err.message);
      });
    return () => {
      active = false;
    };
  }, [accountId, videoId]);

  const save = async () => {
    if (!video) return;
    setSaving(true);
    setError(null);
    try {
      const localizations = { ...(video.localizations || {}) };
      if (locale) {
        localizations[locale] = { title: localeTitle || video.title, description: localeDescription || video.description };
      }
      const updated = await youtubeApi.updateVideo(accountId, videoId, {
        title: video.title,
        description: video.description,
        tags: video.tags,
        categoryId: video.categoryId,
        defaultLanguage: video.defaultLanguage || undefined,
        defaultAudioLanguage: video.defaultAudioLanguage || undefined,
        privacyStatus: video.privacyStatus,
        embeddable: video.embeddable,
        license: video.license,
        madeForKids: video.madeForKids,
        publishAt: video.publishAt || null,
        publicStatsViewable: video.publicStatsViewable,
        localizations: locale ? localizations : undefined,
        recordingDate: video.recordingDate || null,
      });
      setVideo(updated);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (error && !video) return <p className="text-sm text-red-600">{error}</p>;
  if (!video) return <Spinner />;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_280px]">
      <div className="space-y-4">
        {error ? <p className="text-sm text-red-600">{error}</p> : null}
        <Input label={t('ui.advocacy.title')} value={video.title} onChange={(event) => setVideo({ ...video, title: event.target.value })} />
        <Textarea
          label={t('ui.pinterest.description')}
          rows={8}
          value={video.description}
          onChange={(event) => setVideo({ ...video, description: event.target.value })}
        />
        <Input
          label={t('ui.inboxContacts.tags')}
          hint={t('videoId.commaSeparated')}
          value={(video.tags || []).join(', ')}
          onChange={(event) =>
            setVideo({
              ...video,
              tags: event.target.value.split(',').map((tag) => tag.trim()).filter(Boolean),
            })
          }
        />
        <div className="grid gap-3 sm:grid-cols-2">
          <Select
            label={t('ui.youtubeContentVideoId.category')}
            value={video.categoryId}
            options={categories.map((category) => ({ value: category.id, label: category.title }))}
            onChange={(event) => setVideo({ ...video, categoryId: event.target.value })}
          />
          <Select
            label={t('ui.pinterest.privacy')}
            value={video.privacyStatus}
            options={[
              { value: 'public', label: 'Public' },
              { value: 'unlisted', label: 'Unlisted' },
              { value: 'private', label: 'Private' },
            ]}
            onChange={(event) => setVideo({ ...video, privacyStatus: event.target.value })}
          />
          <Select
            label={t('common.language')}
            value={video.defaultLanguage}
            options={[{ value: '', label: 'Default' }, ...languages.map((language) => ({ value: language.id, label: language.name }))]}
            onChange={(event) => setVideo({ ...video, defaultLanguage: event.target.value })}
          />
          <Select
            label={t('ui.youtubeContentVideoId.license')}
            value={video.license}
            options={[
              { value: 'youtube', label: 'Standard YouTube' },
              { value: 'creativeCommon', label: 'Creative Commons' },
            ]}
            onChange={(event) => setVideo({ ...video, license: event.target.value })}
          />
          <Input
            label={t('ui.youtubeContentVideoId.publishAt')}
            type="datetime-local"
            value={video.publishAt ? video.publishAt.slice(0, 16) : ''}
            onChange={(event) =>
              setVideo({
                ...video,
                publishAt: event.target.value ? new Date(event.target.value).toISOString() : null,
                privacyStatus: event.target.value ? 'private' : video.privacyStatus,
              })
            }
          />
          <Input
            label={t('ui.youtubeContentVideoId.recordingDate')}
            type="date"
            value={video.recordingDate ? String(video.recordingDate).slice(0, 10) : ''}
            onChange={(event) => setVideo({ ...video, recordingDate: event.target.value || null })}
          />
        </div>
        <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200">
          <input
            type="checkbox"
            checked={Boolean(video.madeForKids)}
            onChange={(event) => setVideo({ ...video, madeForKids: event.target.checked })}
          />
          <T k="ui.youtubeContentVideoId.madeForKids" />
        </label>
        <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200">
          <input
            type="checkbox"
            checked={Boolean(video.embeddable)}
            onChange={(event) => setVideo({ ...video, embeddable: event.target.checked })}
          />
          <T k="ui.youtubeContentVideoId.allowEmbedding" />
        </label>
        <div className="grid gap-3 sm:grid-cols-3">
          <Input label={t('ui.youtubeContentVideoId.localizationLanguage')} value={locale} onChange={(event) => setLocale(event.target.value)} />
          <Input label={t('ui.youtubeContentVideoId.localizedTitle')} value={localeTitle} onChange={(event) => setLocaleTitle(event.target.value)} />
          <Input
            label={t('ui.youtubeContentVideoId.localizedDescription')}
            value={localeDescription}
            onChange={(event) => setLocaleDescription(event.target.value)}
          />
        </div>
        <div className="flex gap-2">
          <Button onClick={save} isLoading={saving}>
            <T k="common.save" />
          </Button>
          <Button
            variant="danger"
            onClick={async () => {
              if (!(await confirmAction('Delete this video from YouTube?'))) return;
              await youtubeApi.deleteVideo(accountId, videoId);
              router.push('/youtube/content');
            }}
          >
            <T k="common.delete" />
          </Button>
        </div>
      </div>
      <aside className="space-y-3">
        {video.thumbnails?.high?.url ? (
          <img src={video.thumbnails.high.url} alt="" className="w-full rounded-xl" />
        ) : null}
        <PromotePanel provider="youtube" sourceId={videoId} sourceLabel={video.title} />
        <p className="text-xs text-slate-500">
          {video.isShort ? 'Short · ' : ''}
          {video.durationSeconds}s · {video.processingStatus || video.uploadStatus || 'uploaded'}
        </p>
        <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500">
          <T k="ui.youtubeContentVideoId.customThumbnail" />
          <span className="mt-1 block font-normal normal-case tracking-normal text-slate-400">
            <T k="ui.youtubeContentVideoId.thumbnailABTestsAre" />
          </span>
          <input
            className="mt-1 block w-full text-sm"
            type="file"
            accept="image/jpeg,image/png"
            onChange={async (event) => {
              const file = event.target.files?.[0];
              if (!file) return;
              setError(null);
              try {
                const encoded = await fileToBase64(file);
                await youtubeApi.setThumbnail(accountId, videoId, encoded);
                setVideo(await youtubeApi.getVideo(accountId, videoId));
              } catch (err: any) {
                setError(err.message);
              }
            }}
          />
        </label>
        {video.suggestions ? (
          <p className="text-xs text-slate-500"><T k="ui.youtubeContentVideoId.youtubeSuggestionsAreAvailableFor" /></p>
        ) : null}
      </aside>
    </div>
  );
}
