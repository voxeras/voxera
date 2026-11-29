'use client';

import { T } from '@/components/i18n/t';
import { useI18n } from '@/lib/i18n/provider';
import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Input, Button } from '@voxera/ui';
import { useCreateListeningStream } from '../hooks/use-listening';
import { notify } from '@/lib/feedback/notify';

export function StreamBuilder() {
  const { t } = useI18n();
  const router = useRouter();
  const createMutation = useCreateListeningStream();

  const [name, setName] = React.useState('');
  const [description, setDescription] = React.useState('');
  const [keywords, setKeywords] = React.useState('');
  const [excluded, setExcluded] = React.useState('');
  const [providers, setProviders] = React.useState<string[]>(['youtube', 'reddit', 'bluesky', 'mastodon']);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !keywords.trim()) return;

    try {
      await createMutation.mutateAsync({
        name: name.trim(),
        description: description.trim() || undefined,
        keywords: keywords.split(',').map((k) => k.trim()).filter(Boolean),
        excludedKeywords: excluded ? excluded.split(',').map((k) => k.trim()).filter(Boolean) : [],
        providers,
      });
      router.push('/listening');
    } catch (err: any) {
      notify.error(err.message || 'Failed to create listening stream');
    }
  };

  return (
    <form onSubmit={handleSubmit} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-4 max-w-2xl">
      <Input
        label={t('ui.componentsStreamBuilder.streamName')}
        placeholder={t('ui.componentsStreamBuilder.eGCompetitorIntelligenceHootsuite')}
        value={name}
        onChange={(e) => setName(e.target.value)}
        required
      />

      <Input
        label={t('ui.analyticsCustomMetrics.descriptionOptional')}
        placeholder={t('ui.componentsStreamBuilder.describeThePurposeOfThis')}
        value={description}
        onChange={(e) => setDescription(e.target.value)}
      />

      <Input
        label={t('ui.componentsStreamBuilder.includeKeywordsHandlesHashtagsComma')}
        placeholder={t('ui.componentsStreamBuilder.brandCampaignProductName')}
        value={keywords}
        onChange={(e) => setKeywords(e.target.value)}
        required
      />

      <Input
        label={t('ui.componentsStreamBuilder.excludeKeywordsOptionalCommaSeparated')}
        placeholder={t('ui.componentsStreamBuilder.giveawaySpamScam')}
        value={excluded}
        onChange={(e) => setExcluded(e.target.value)}
      />

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium text-slate-700 dark:text-slate-300"><T k="ui.componentsStreamBuilder.sources" /></legend>
        <p className="text-xs text-slate-500">
          <T k="ui.componentsStreamBuilder.officialSearchYoutubeRedditBluesky" />
        </p>
        <div className="flex flex-wrap gap-2">
          {['youtube', 'reddit', 'bluesky', 'mastodon', 'x', 'facebook', 'instagram', 'tiktok', 'news', 'blogs', 'forums', 'reviews', 'pinterest'].map((provider) => (
            <label key={provider} className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
              <input
                type="checkbox"
                checked={providers.includes(provider)}
                onChange={() =>
                  setProviders((current) =>
                    current.includes(provider)
                      ? current.filter((item) => item !== provider)
                      : [...current, provider]
                  )
                }
              />
              {provider}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
        <Button variant="outline" size="sm" type="button" onClick={() => router.push('/listening')}>
          <T k="feedback.cancel" />
        </Button>
        <Button
          variant="default"
          size="sm"
          type="submit"
          isLoading={createMutation.isPending}
          className="font-bold"
        >
          <T k="ui.componentsStreamBuilder.createListeningStream" />
        </Button>
      </div>
    </form>
  );
}
