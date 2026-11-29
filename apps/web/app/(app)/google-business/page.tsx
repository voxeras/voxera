'use client';

import { T } from '@/components/i18n/t';
import * as React from 'react';
import { PostStudio } from '../../../components/studio/post-studio';
import { StudioShell, useStudio } from '../../../components/studio/studio-shell';
import { studioApi } from '../../../lib/api/studios';
import { Button, Input } from '@voxera/ui';
import { useI18n } from '../../../lib/i18n/provider';

function Reviews() {
  const { t } = useI18n();
  const { accountId } = useStudio();
  const [reviews, setReviews] = React.useState<any[]>([]);
  const [reply, setReply] = React.useState('');
  const [selected, setSelected] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const load = React.useCallback(() => {
    studioApi.list('google_business', accountId, 'reviews').then((rows) => setReviews(Array.isArray(rows) ? rows : [])).catch((err: Error) => setError(err.message));
  }, [accountId]);

  React.useEffect(() => { load(); }, [load]);

  return (
    <section className="space-y-3">
      <h2 className="text-sm font-semibold"><T k="nav.reviews" /></h2>
      {error ? <p className="text-sm text-red-600">{error}</p> : null}
      {reviews.map((review) => (
        <article key={review.id} className="rounded-2xl border border-slate-200 p-4 text-sm dark:border-slate-800">
          <p className="font-medium">{review.author}</p>
          <p className="mt-1">{review.text || 'No comment text was returned.'}</p>
          {review.reply ? <p className="mt-2 text-slate-500"><T k="ui.googleBusiness.reply" />{' '}{review.reply}</p> : null}
          <Button size="sm" variant="outline" className="mt-2" onClick={() => setSelected(review.id)}><T k="common.reply" /></Button>
        </article>
      ))}
      {selected ? (
        <div className="flex gap-2">
          <Input value={reply} placeholder={t('ui.googleBusiness.reviewReply')} onChange={(event) => setReply(event.target.value)} />
          <Button onClick={() => studioApi.post('google_business', accountId, `reviews/${encodeURIComponent(selected)}/reply`, { text: reply }).then(load).catch((err: Error) => setError(err.message))}>
            <T k="ui.googleBusiness.send" />
          </Button>
        </div>
      ) : null}
    </section>
  );
}

export default function GoogleBusinessStudioPage() {
  const { t } = useI18n();
  return (
    <StudioShell provider="google_business" providers={['google_business']} title={t('studios.googleBusinessTitle')} description={t('studios.googleBusinessDescription')} storageKey="voxera.google-business.account">
      <PostStudio listPath="posts" editable canDelete insights insightsParam="postId" commentsEnabled={false} />
      <Reviews />
    </StudioShell>
  );
}
