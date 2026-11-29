'use client';

import * as React from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@voxera/ui';
import { reviewsApi, REVIEW_PROVIDER_LABEL, type Review, type ReviewAccount } from '../../../lib/api/reviews';
import { ReviewSourcesPanel } from '../../../features/reviews/review-sources-panel';
import { notify } from '../../../lib/feedback/notify';
import { QueryErrorState } from '../../../components/feedback/query-error-state';
import { useHasPermission } from '../../../lib/permissions/use-permission';
import { T } from '../../../components/i18n/t';
import { useI18n } from '../../../lib/i18n/provider';
import { fmt } from '../../../lib/i18n/format';

const errorText = (err: unknown) => (err instanceof Error && err.message ? err.message : 'Something went wrong. Please try again.');

function Stars({ rating }: { rating: number }) {
  return (
    <span aria-label={`${rating} out of 5 stars`} className="tracking-tight text-amber-500">
      {'★'.repeat(rating)}
      <span className="text-slate-300 dark:text-slate-600">{'★'.repeat(5 - rating)}</span>
    </span>
  );
}

function Score({ review }: { review: Review }) {
  if (review.rating !== null) return <Stars rating={review.rating} />;
  if (review.recommendation === 'positive') return <span className="text-xs font-semibold text-emerald-600"><T k="reviews.recommends" /></span>;
  if (review.recommendation === 'negative') return <span className="text-xs font-semibold text-red-600"><T k="reviews.notRecommends" /></span>;
  return null;
}

function Summary() {
  const q = useQuery({ queryKey: ['reviews', 'summary'], queryFn: () => reviewsApi.summary(90) });
  if (q.isError) return <QueryErrorState error={q.error} what="the review summary" onRetry={() => q.refetch()} />;
  const s = q.data;
  const maxCount = Math.max(1, ...(s?.distribution.map((d) => d.count) || [1]));
  const tile = (label: string, value: React.ReactNode, tone?: string) => (
    <div className="rounded-2xl border border-line bg-card p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
      <p className={`mt-1 text-2xl font-semibold ${tone || 'text-ink'}`}>{q.isLoading ? '—' : value}</p>
    </div>
  );
  return (
    <div className="grid gap-4 xl:grid-cols-[1fr_280px]">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {tile('Average rating', s?.averageRating !== null && s?.averageRating !== undefined ? `${s.averageRating} ★` : '—')}
        {tile('Recommend', s?.recommendRate !== null && s?.recommendRate !== undefined ? `${s.recommendRate}%` : '—')}
        {tile('Replied', s?.responseRate !== null && s?.responseRate !== undefined ? `${s.responseRate}%` : '—')}
        {tile(
          'Low ratings to answer',
          s?.lowRatingsNeedingReply ?? '—',
          s?.lowRatingsNeedingReply ? 'text-red-600' : undefined
        )}
      </div>
      <div className="rounded-2xl border border-line bg-card p-4 text-xs">
        <p className="mb-2 font-semibold uppercase tracking-wide text-slate-500">Last 90 days · {s?.total ?? 0} reviews</p>
        {[5, 4, 3, 2, 1].map((stars) => {
          const count = s?.distribution.find((d) => d.stars === stars)?.count || 0;
          return (
            <div key={stars} className="flex items-center gap-2 py-0.5">
              <span className="w-6 text-right">{stars}★</span>
              <div className="h-2 flex-1 rounded-full bg-slate-100 dark:bg-slate-800">
                <div className="h-2 rounded-full bg-amber-400" style={{ width: `${(count / maxCount) * 100}%` }} />
              </div>
              <span className="w-6 text-slate-500">{count}</span>
            </div>
          );
        })}
        {s?.medianResponseHours !== null && s?.medianResponseHours !== undefined && (
          <p className="mt-2 text-slate-500"><T k="ui.reviews.typicalReplyTime" />{' '}{s.medianResponseHours < 24 ? `${s.medianResponseHours} h` : `${Math.round(s.medianResponseHours / 24)} days`}</p>
        )}
      </div>
    </div>
  );
}

function ReviewCard({ review, account, canReply, highlighted }: { review: Review; account?: ReviewAccount; canReply: boolean; highlighted: boolean }) {
  const { t } = useI18n();
  const client = useQueryClient();
  const [open, setOpen] = React.useState(highlighted && !review.reply);
  const [text, setText] = React.useState('');
  const [suggestions, setSuggestions] = React.useState<Array<{ tone: string; text: string }>>([]);
  const ref = React.useRef<HTMLElement>(null);

  React.useEffect(() => {
    if (highlighted) ref.current?.scrollIntoView({ block: 'center' });
  }, [highlighted]);

  const send = useMutation({
    mutationFn: () => reviewsApi.reply(review._id, text),
    onSuccess: () => {
      notify.success('Reply posted.');
      setOpen(false);
      setText('');
      client.invalidateQueries({ queryKey: ['reviews'] });
    },
    onError: (err) => notify.error(errorText(err)),
  });
  const suggest = useMutation({
    mutationFn: () => reviewsApi.suggestions(review._id),
    onSuccess: (data) => setSuggestions(data.suggestions),
    onError: (err) => notify.error(errorText(err)),
  });

  const low = (review.rating !== null && review.rating <= 2) || review.recommendation === 'negative';
  return (
    <article
      ref={ref}
      className={`rounded-2xl border bg-card p-5 ${highlighted ? 'ring-2 ring-indigo-400' : ''} ${low && !review.reply ? 'border-red-200 dark:border-red-900/50' : 'border-line'}`}
    >
      <header className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
        <span className="font-semibold text-ink">{review.authorName}</span>
        <Score review={review} />
        <span className="text-xs text-slate-500">
          {fmt.date(review.reviewedAt)} · {account?.name || 'Location'} ·{' '}
          {REVIEW_PROVIDER_LABEL[review.provider] || review.provider}
          {review.url ? (
            <>
              {' · '}
              <a href={review.url} target="_blank" rel="noreferrer" className="text-indigo-600 underline">
                {review.provider === 'yelp' ? 'Read on Yelp' : review.provider === 'trustpilot' ? 'Read on Trustpilot' : 'Open'}
              </a>
            </>
          ) : null}
        </span>
        {!review.reply && review.provider !== 'yelp' && <span className="ml-auto rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-700 dark:bg-amber-950/40 dark:text-amber-400"><T k="reviews.needsReply" /></span>}
      </header>
      <p className="mt-2 whitespace-pre-wrap text-sm text-slate-700 dark:text-slate-300">{review.text || <em className="text-slate-400"><T k="reviews.ratingOnly" /></em>}</p>

      {review.reply ? (
        <div className="mt-3 rounded-xl bg-slate-50 p-3 text-sm dark:bg-slate-900">
          <p className="text-xs font-semibold text-slate-500">
            Your reply · {fmt.date(review.reply.at)}
            {review.reply.source === 'platform' ? ' · posted outside Voxera' : ''}
          </p>
          <p className="mt-1 whitespace-pre-wrap">{review.reply.text}</p>
        </div>
      ) : review.provider === 'yelp' ? (
        <p className="mt-3 text-xs text-slate-500"><T k="reviews.yelpNoReplies" /></p>
      ) : canReply ? (
        open ? (
          <div className="mt-3 space-y-2">
            {suggestions.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-slate-500"><T k="reviews.aiDrafts" /></p>
                {suggestions.map((s, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setText(s.text)}
                    className="block w-full rounded-xl border border-line p-2 text-left text-xs hover:border-indigo-300 hover:bg-indigo-50/50 dark:hover:bg-indigo-950/30"
                  >
                    <span className="font-semibold capitalize">{s.tone}:</span> {s.text}
                  </button>
                ))}
              </div>
            )}
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={4000}
              rows={3}
              placeholder={t('reviews.replyPlaceholder')}
              aria-label={t('common.reply')}
              className="w-full rounded-xl border border-line bg-white p-3 text-sm dark:bg-slate-900"
            />
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="primary" disabled={!text.trim()} isLoading={send.isPending} onClick={() => send.mutate()}>
                <T k="reviews.postReply" />
              </Button>
              <Button size="sm" variant="outline" isLoading={suggest.isPending} onClick={() => suggest.mutate()}>
                {suggestions.length ? 'New drafts' : 'Draft with AI'}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setOpen(false)}>
                <T k="feedback.cancel" />
              </Button>
            </div>
            <p className="text-xs text-slate-500">Replies are public and appear under the review on {REVIEW_PROVIDER_LABEL[review.provider] || review.provider}.</p>
          </div>
        ) : (
          <Button size="sm" variant="outline" className="mt-3" onClick={() => setOpen(true)}>
            <T k="common.reply" />
          </Button>
        )
      ) : null}
    </article>
  );
}

export default function ReviewsPage() {
  const { t } = useI18n();
  const params = useSearchParams();
  const highlight = params.get('review');
  const client = useQueryClient();
  const canReply = useHasPermission('inbox:update');
  const canManageSources = useHasPermission('social_accounts:connect');
  const [downloading, setDownloading] = React.useState(false);
  const downloadPdf = async () => {
    setDownloading(true);
    try {
      const blob = await reviewsApi.reportPdf(90);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `review-report-${new Date().toISOString().slice(0, 10)}.pdf`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      notify.error(errorText(err));
    } finally {
      setDownloading(false);
    }
  };
  // Coming back from the Trustpilot sign-in page.
  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('connected') === 'trustpilot') notify.success('Trustpilot is connected. Its reviews are syncing now.');
    const error = params.get('error');
    if (error) notify.error(error);
    if (params.has('connected') || error) window.history.replaceState(null, '', window.location.pathname);
  }, []);
  const [filters, setFilters] = React.useState<{ provider: string; rating: string; needsReply: boolean; page: number }>({ provider: '', rating: '', needsReply: false, page: 1 });
  const list = useQuery({
    queryKey: ['reviews', 'list', filters],
    queryFn: () => reviewsApi.list({ provider: filters.provider || undefined, rating: filters.rating ? Number(filters.rating) : undefined, needsReply: filters.needsReply, page: filters.page }),
  });
  const sync = useMutation({
    mutationFn: reviewsApi.sync,
    onSuccess: (r) => {
      notify.success(r.created ? `Found ${r.created} new review${r.created === 1 ? '' : 's'}.` : 'You’re up to date.');
      if (r.failed) notify.error(`${r.failed} account${r.failed === 1 ? '' : 's'} couldn’t be checked. Reconnect them in Social accounts.`);
      client.invalidateQueries({ queryKey: ['reviews'] });
    },
    onError: (err) => notify.error(errorText(err)),
  });

  const accounts = list.data?.accounts || [];
  const total = list.data?.pagination.total || 0;
  const pages = Math.max(1, Math.ceil(total / 25));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink"><T k="reviews.title" /></h1>
          <p className="mt-1 text-sm text-slate-500"><T k="reviews.subtitle" /></p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" isLoading={downloading} onClick={downloadPdf}>
            <T k="reviews.downloadPdf" />
          </Button>
          <Button variant="outline" size="sm" isLoading={sync.isPending} onClick={() => sync.mutate()}>
            <T k="reviews.checkNew" />
          </Button>
        </div>
      </div>

      <Summary />

      <ReviewSourcesPanel canManage={canManageSources} />

      <div className="flex flex-wrap items-center gap-2 text-sm">
        <select aria-label={t('reviews.network')} className="rounded-xl border border-line bg-card px-3 py-2" value={filters.provider} onChange={(e) => setFilters({ ...filters, provider: e.target.value, page: 1 })}>
          <option value=""><T k="common.allNetworks" /></option>
          <option value="google_business">{'Google'}</option>
          <option value="facebook">{'Facebook'}</option>
          <option value="trustpilot">{'Trustpilot'}</option>
          <option value="yelp">{'Yelp'}</option>
        </select>
        <select aria-label={t('reviews.rating')} className="rounded-xl border border-line bg-card px-3 py-2" value={filters.rating} onChange={(e) => setFilters({ ...filters, rating: e.target.value, page: 1 })}>
          <option value=""><T k="reviews.anyRating" /></option>
          {[5, 4, 3, 2, 1].map((n) => (
            <option key={n} value={n}>
              {n} star{n === 1 ? '' : 's'}
            </option>
          ))}
        </select>
        <label className="flex items-center gap-1.5">
          <input type="checkbox" checked={filters.needsReply} onChange={(e) => setFilters({ ...filters, needsReply: e.target.checked, page: 1 })} />
          <T k="reviews.needsReply" />
        </label>
      </div>

      {list.isLoading ? (
        <p className="py-10 text-center text-sm text-slate-500"><T k="reviews.loading" /></p>
      ) : list.isError ? (
        <QueryErrorState error={list.error} what="reviews" onRetry={() => list.refetch()} />
      ) : accounts.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line p-10 text-center text-sm text-slate-500">
          Connect a Google Business location or Facebook Page, or add a review site above, to see reviews here.{' '}
          <Link href="/social" className="font-semibold text-indigo-600">
            <T k="reviews.connectAccount" />
          </Link>
        </div>
      ) : list.data!.reviews.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line p-10 text-center text-sm text-slate-500">
          {filters.provider || filters.rating || filters.needsReply ? 'No reviews match these filters.' : 'No reviews yet. Check for new reviews, or wait for the next sync.'}
        </div>
      ) : (
        <div className="space-y-3">
          {list.data!.reviews.map((review) => (
            <ReviewCard
              key={review._id}
              review={review}
              account={accounts.find((a) => a.id === review.socialProviderAccountId)}
              canReply={canReply}
              highlighted={highlight === review._id}
            />
          ))}
          {pages > 1 && (
            <div className="flex items-center justify-end gap-2 text-sm">
              <Button size="sm" variant="outline" disabled={filters.page <= 1} onClick={() => setFilters({ ...filters, page: filters.page - 1 })}>
                <T k="common.previous" />
              </Button>
              <span className="text-slate-500">
                <T k="ui.reviews.page" />{' '}{filters.page} of {pages}
              </span>
              <Button size="sm" variant="outline" disabled={filters.page >= pages} onClick={() => setFilters({ ...filters, page: filters.page + 1 })}>
                <T k="common.next" />
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
