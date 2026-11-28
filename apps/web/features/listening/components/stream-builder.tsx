'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Input, Button } from '@voxera/ui';
import { useCreateListeningStream } from '../hooks/use-listening';
import { notify } from '@/lib/feedback/notify';

export function StreamBuilder() {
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
        label="Stream Name"
        placeholder="e.g. Competitor Intelligence: Hootsuite vs Sprout"
        value={name}
        onChange={(e) => setName(e.target.value)}
        required
      />

      <Input
        label="Description (Optional)"
        placeholder="Describe the purpose of this stream..."
        value={description}
        onChange={(e) => setDescription(e.target.value)}
      />

      <Input
        label="Include Keywords / Handles / Hashtags (Comma-separated)"
        placeholder="@brand, #campaign, product name"
        value={keywords}
        onChange={(e) => setKeywords(e.target.value)}
        required
      />

      <Input
        label="Exclude Keywords (Optional, comma-separated)"
        placeholder="giveaway, spam, scam"
        value={excluded}
        onChange={(e) => setExcluded(e.target.value)}
      />

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium text-slate-700 dark:text-slate-300">Sources</legend>
        <p className="text-xs text-slate-500">
          Official search: YouTube, Reddit, Bluesky, Mastodon, X. News and Meta/TikTok public mentions need a data partner.
        </p>
        <div className="flex flex-wrap gap-2">
          {['youtube', 'reddit', 'bluesky', 'mastodon', 'x', 'facebook', 'instagram', 'tiktok', 'news', 'blogs', 'forums', 'pinterest'].map((provider) => (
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
          Cancel
        </Button>
        <Button
          variant="default"
          size="sm"
          type="submit"
          isLoading={createMutation.isPending}
          className="font-bold"
        >
          Create Listening Stream
        </Button>
      </div>
    </form>
  );
}
