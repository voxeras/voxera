'use client';

import { T } from '@/components/i18n/t';
import { useI18n } from '@/lib/i18n/provider';
import * as React from 'react';
import { Button } from '@voxera/ui';
import { aiImagesApi, type MediaAssetRecord } from '../../lib/api/media';
import { useBrandKit } from '../../lib/query/hooks/use-organizations';

/** Must match IMAGE_CREDITS on the API. */
const CREDITS_PER_IMAGE = 50;

/**
 * Describe an image and generate it with AI. Results go to the media library; `onPick` lets
 * Compose attach one straight away.
 */
export function AiImageGenerator({ onClose, onPick }: { onClose: () => void; onPick?: (asset: MediaAssetRecord) => void }) {
  const { t } = useI18n();
  const brandKit = useBrandKit();
  const [prompt, setPrompt] = React.useState('');
  const [aspect, setAspect] = React.useState<'square' | 'portrait' | 'landscape'>('square');
  const [count, setCount] = React.useState(2);
  const [useBrand, setUseBrand] = React.useState(true);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [results, setResults] = React.useState<MediaAssetRecord[]>([]);

  async function generate(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const r = await aiImagesApi.generate({ prompt, aspect, count, brandColors: useBrand && brandKit?.colors?.length ? brandKit.colors : undefined });
      setResults(r.assets);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Images couldn’t be generated.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/60 p-4" role="dialog" aria-modal="true" aria-label={t('ui.aiImageGenerator.generateAnImageWithAi')}>
      <div className="max-h-[90vh] w-full max-w-2xl space-y-4 overflow-y-auto rounded-2xl bg-card p-6 shadow-2xl">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-ink"><T k="ui.aiImageGenerator.generateAnImageWithAi" /></h2>
          <button type="button" className="text-slate-400 hover:text-ink" onClick={onClose} aria-label={t('common.close')}>
            ✕
          </button>
        </div>
        <form className="space-y-3" onSubmit={generate}>
          <textarea
            className="w-full rounded-xl border border-line bg-white p-3 text-sm dark:bg-slate-900"
            rows={3}
            required
            minLength={3}
            maxLength={2000}
            placeholder={t('ui.aiImageGenerator.aFlatLayOfIced')}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            aria-label={t('ui.aiImageGenerator.imageDescription')}
          />
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <select className="rounded-lg border border-line bg-white px-2.5 py-1.5 dark:bg-slate-900" value={aspect} onChange={(e) => setAspect(e.target.value as typeof aspect)} aria-label={t('ui.aiImageGenerator.shape')}>
              <option value="square"><T k="ui.aiImageGenerator.squareFeed" /></option>
              <option value="portrait"><T k="ui.aiImageGenerator.portraitStoriesReels" /></option>
              <option value="landscape"><T k="ui.aiImageGenerator.landscapeYoutubeXLinkedin" /></option>
            </select>
            <select className="rounded-lg border border-line bg-white px-2.5 py-1.5 dark:bg-slate-900" value={count} onChange={(e) => setCount(Number(e.target.value))} aria-label={t('ui.aiImageGenerator.howMany')}>
              {[1, 2, 3, 4].map((n) => (
                <option key={n} value={n}>
                  {n} image{n > 1 ? 's' : ''}
                </option>
              ))}
            </select>
            {brandKit?.colors?.length ? (
              <label className="flex items-center gap-1.5">
                <input type="checkbox" checked={useBrand} onChange={(e) => setUseBrand(e.target.checked)} />
                <T k="ui.aiImageGenerator.useBrandColours" />
                <span className="flex gap-0.5">
                  {brandKit.colors.slice(0, 6).map((c) => (
                    <span key={c} className="h-3 w-3 rounded-full" style={{ background: c }} />
                  ))}
                </span>
              </label>
            ) : null}
          </div>
          <p className="text-xs text-slate-500">
            <T k="ui.aiImageGenerator.uses" />{' '}{CREDITS_PER_IMAGE * count} AI credits. Images are saved to your media library and labelled as AI-generated. Check that they’re right for your brand before posting.
          </p>
          {error && (
            <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300">
              {error}
            </p>
          )}
          <Button type="submit" isLoading={busy} disabled={prompt.trim().length < 3}>
            {busy ? 'Generating… (up to a minute)' : 'Generate'}
          </Button>
        </form>
        {results.length > 0 && (
          <div className="grid grid-cols-2 gap-3">
            {results.map((a) => (
              <div key={a._id} className="space-y-2">
                {a.url ? <img src={a.url} alt="AI-generated" className="aspect-square w-full rounded-xl object-cover" /> : null}
                {onPick && (
                  <Button size="sm" variant="outline" className="w-full" onClick={() => onPick(a)}>
                    <T k="ui.aiImageGenerator.useThisImage" />
                  </Button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
