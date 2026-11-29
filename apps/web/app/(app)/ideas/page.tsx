'use client';

import { T } from '@/components/i18n/t';
import { useI18n } from '@/lib/i18n/provider';
import * as React from 'react';
import Link from 'next/link';
import { Button, EmptyState, Input, Spinner } from '@voxera/ui';
import { apiClient } from '../../../lib/api/client';

interface IdeaDraft {
  id: string;
  title: string;
  text: string;
  updatedAt?: string;
}

export default function IdeasPage() {
  const { t } = useI18n();
  const [drafts, setDrafts] = React.useState<IdeaDraft[]>([]);
  const [prompt, setPrompt] = React.useState('');
  const [generated, setGenerated] = React.useState('');
  const [loading, setLoading] = React.useState(true);
  const [note, setNote] = React.useState<string | null>(null);

  const load = React.useCallback(() => {
    setLoading(true);
    apiClient
      .get<IdeaDraft[]>('/api/v1/ideas')
      .then(setDrafts)
      .catch(() => setDrafts([]))
      .finally(() => setLoading(false));
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white"><T k="nav.ideas" /></h1>
        <p className="mt-1 max-w-2xl text-sm text-slate-500">
          <T k="ui.ideas.unusedDraftsFromTheContent" />
        </p>
      </div>
      <form
        className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
        onSubmit={async (event) => {
          event.preventDefault();
          setNote(null);
          try {
            const result = await apiClient.post<{ text: string; saved: { id: string; title: string } | null }>(
              '/api/v1/ideas/generate',
              { prompt }
            );
            setGenerated(result.text);
            setNote(result.saved ? `Saved as ${result.saved.title}.` : 'The AI provider returned no text.');
            load();
          } catch (err: any) {
            setNote(err.message || 'Generate did not run.');
          }
        }}
      >
        <Input label={t('ui.ideas.prompt')} value={prompt} onChange={(event) => setPrompt(event.target.value)} required fullWidth />
        <Button size="sm" type="submit">
          <T k="ui.ideas.generateAndSave" />
        </Button>
        {note ? <p className="text-xs text-slate-500">{note}</p> : null}
        {generated ? <p className="whitespace-pre-wrap text-sm text-slate-700 dark:text-slate-200">{generated}</p> : null}
      </form>
      {loading ? (
        <div className="flex h-40 items-center justify-center">
          <Spinner size="md" color="primary" />
        </div>
      ) : drafts.length === 0 ? (
        <EmptyState title={t('ui.ideas.noUnusedDrafts')} description="Drafts appear here after you save content that has not published yet." />
      ) : (
        <ul className="space-y-3">
          {drafts.map((draft) => (
            <li key={draft.id} className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <Link href={`/content/${draft.id}`} className="text-sm font-bold text-slate-900 dark:text-white">
                <T k={draft.title} />
              </Link>
              <p className="mt-1 line-clamp-3 text-xs text-slate-500">{draft.text}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
