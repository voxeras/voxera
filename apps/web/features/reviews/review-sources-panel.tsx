'use client';

import { useI18n } from '@/lib/i18n/provider';
import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@voxera/ui';
import { reviewsApi } from '../../lib/api/reviews';
import { notify } from '../../lib/feedback/notify';
import { T } from '../../components/i18n/t';

const errorText = (err: unknown) => (err instanceof Error && err.message ? err.message : 'Something went wrong. Please try again.');

/** Trustpilot and Yelp connect here; Google and Facebook come from connected social accounts. */
export function ReviewSourcesPanel({ canManage }: { canManage: boolean }) {
  const { t } = useI18n();
  const client = useQueryClient();
  const q = useQuery({ queryKey: ['reviews', 'sources'], queryFn: () => reviewsApi.sources() });
  const [domain, setDomain] = React.useState('');
  const [yelp, setYelp] = React.useState('');
  const refresh = () => client.invalidateQueries({ queryKey: ['reviews'] });

  const trustpilot = useMutation({
    mutationFn: () => reviewsApi.connectTrustpilot(domain),
    onSuccess: ({ url }) => window.location.assign(url),
    onError: (err) => notify.error(errorText(err)),
  });
  const addYelp = useMutation({
    mutationFn: () => reviewsApi.addYelp(yelp),
    onSuccess: ({ name }) => {
      notify.success(`${name} added. Yelp shares up to 3 review excerpts per business.`);
      setYelp('');
      refresh();
    },
    onError: (err) => notify.error(errorText(err)),
  });
  const remove = useMutation({
    mutationFn: (id: string) => reviewsApi.removeSource(id),
    onSuccess: () => {
      notify.success('Review site disconnected and its reviews removed.');
      refresh();
    },
    onError: (err) => notify.error(errorText(err)),
  });

  const data = q.data;
  if (!data) return null;
  const { sources, available, yelpAddon } = data;
  if (!sources.length && !available.trustpilot && !available.yelp) return null;

  return (
    <details className="rounded-2xl border border-line bg-card p-4 text-sm" open={sources.length > 0}>
      <summary className="cursor-pointer font-semibold text-ink">
        <T k="reviews.sites" />
        {sources.length ? ` (${sources.length})` : ''}
      </summary>
      {sources.length ? (
        <ul className="mt-3 space-y-2">
          {sources.map((s) => (
            <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line px-3 py-2">
              <span>
                <span className="font-semibold">{s.provider === 'trustpilot' ? 'Trustpilot' : 'Yelp'}</span> ·{' '}
                {s.url ? (
                  <a href={s.url} target="_blank" rel="noreferrer" className="text-indigo-600 underline">
                    {s.name}
                  </a>
                ) : (
                  s.name
                )}
                {s.provider === 'yelp' ? <span className="text-xs text-slate-500">
                    {' · '}
                    <T k="reviews.viewOnly" />
                  </span> : null}
                {s.status === 'needs_reconnect' ? (
                  <span className="text-xs text-red-600"> · sign in again</span>
                ) : s.lastError ? (
                  <span className="text-xs text-amber-700"> · {s.lastError}</span>
                ) : null}
              </span>
              {canManage ? (
                <Button size="sm" variant="ghost" isLoading={remove.isPending && remove.variables === s.id} onClick={() => remove.mutate(s.id)}>
                  <T k="common.disconnect" />
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
      {sources.some((s) => s.provider === 'trustpilot') ? (
        <p className="mt-2 text-xs text-slate-500">
          <T k="reviews.fromTrustpilot" />{' '}
          <a href="https://www.trustpilot.com" target="_blank" rel="noreferrer" className="font-semibold text-[#00b67a]">
            ★ Trustpilot
          </a>
        </p>
      ) : null}
      {canManage ? (
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          {available.trustpilot ? (
            <form
              className="space-y-2"
              onSubmit={(e) => {
                e.preventDefault();
                trustpilot.mutate();
              }}
            >
              <label className="block text-xs font-semibold text-slate-500" htmlFor="tp-domain">
                <T k="reviews.tpDomain" />
              </label>
              <div className="flex gap-2">
                <input
                  id="tp-domain"
                  value={domain}
                  onChange={(e) => setDomain(e.target.value)}
                  placeholder={t('ui.reviewSourcesPanel.acmeCom')}
                  className="min-w-0 flex-1 rounded-xl border border-line bg-white px-3 py-2 dark:bg-slate-900"
                />
                <Button size="sm" type="submit" disabled={!domain.trim()} isLoading={trustpilot.isPending}>
                  <T k="common.connectShort" />
                </Button>
              </div>
              <p className="text-xs text-slate-500"><T k="reviews.tpHint" /></p>
            </form>
          ) : null}
          {available.yelp && !yelpAddon ? (
            <div className="space-y-2 rounded-xl border border-dashed border-line p-3">
              <p className="text-xs font-semibold text-slate-500"><T k="reviews.yelpBusiness" /></p>
              <p className="text-xs text-slate-600 dark:text-slate-300"><T k="reviews.yelpAddon" /></p>
              <a href="/settings/billing#addons" className="inline-block text-xs font-semibold text-indigo-600 underline">
                <T k="reviews.yelpAddonCta" />
              </a>
            </div>
          ) : null}
          {available.yelp && yelpAddon ? (
            <form
              className="space-y-2"
              onSubmit={(e) => {
                e.preventDefault();
                addYelp.mutate();
              }}
            >
              <label className="block text-xs font-semibold text-slate-500" htmlFor="yelp-biz">
                <T k="reviews.yelpBusiness" />
              </label>
              <div className="flex gap-2">
                <input
                  id="yelp-biz"
                  value={yelp}
                  onChange={(e) => setYelp(e.target.value)}
                  placeholder="https://www.yelp.com/biz/your-business"
                  className="min-w-0 flex-1 rounded-xl border border-line bg-white px-3 py-2 dark:bg-slate-900"
                />
                <Button size="sm" type="submit" disabled={!yelp.trim()} isLoading={addYelp.isPending}>
                  <T k="common.add" />
                </Button>
              </div>
              <p className="text-xs text-slate-500"><T k="reviews.yelpHint" /></p>
            </form>
          ) : null}
        </div>
      ) : null}
    </details>
  );
}
