'use client';

import { T } from '@/components/i18n/t';
import * as React from 'react';
import { Avatar, ProviderBadge, Button } from '@voxera/ui';
import { SentimentBadge } from './sentiment-badge';
import type { ListeningMention } from '../types/listening.types';
import type { SocialProviderType } from '@voxera/types';
import { listeningApi } from '../../../lib/api/listening';
import { useRouter } from 'next/navigation';
import { fmt } from '../../../lib/i18n/format';
import { useI18n } from '../../../lib/i18n/provider';

export function MentionCard({ mention }: { mention: ListeningMention }) {
  const router = useRouter();
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [hidden, setHidden] = React.useState(false);
  const { t } = useI18n();
  const flag = async (undo: boolean) => {
    setBusy(true);
    setError(null);
    try {
      await listeningApi.markNotRelevant(mention.id, undo);
      setHidden(!undo);
    } catch (err: any) {
      setError(err.message || t('listening.flagFailed'));
    } finally {
      setBusy(false);
    }
  };
  const { author, provider, content, sentiment, sentimentScore, matchedKeywords, engagement, createdAt, url } =
    mention;

  if (hidden) {
    return (
      <div className="flex items-center justify-between rounded-2xl border border-dashed border-slate-200 bg-white p-4 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900">
        <span>{t('listening.hiddenNotRelevant')}</span>
        <Button variant="ghost" size="sm" className="text-xs" disabled={busy} onClick={() => flag(true)}>
          {t('listening.undo')}
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 space-y-3">
      {/* Author Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Avatar name={author.name} src={author.avatar} size="md" />
          <div>
            <div className="flex items-center gap-1.5">
              <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                {author.name}
              </h4>
              {author.isVerified && <span className="text-blue-500 text-xs">✓</span>}
            </div>
            <span className="text-[11px] text-slate-400 font-mono">
              {author.handle}
              {author.followersCount && ` • ${fmt.number(author.followersCount)} followers`}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <SentimentBadge sentiment={sentiment} score={sentimentScore} />
          <ProviderBadge provider={provider as SocialProviderType} size="sm" variant="compact" />
        </div>
      </div>

      {/* Content */}
      <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
        {content}
      </p>

      {/* Keyword tags */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-[10px] uppercase font-bold text-slate-400"><T k="ui.componentsMentionCard.matches" /></span>
        {matchedKeywords.map((kw) => (
          <span
            key={kw}
            className="rounded-md bg-primary-50 px-2 py-0.5 text-[10px] font-bold text-primary-700 dark:bg-primary-950/50 dark:text-primary-300"
          >
            {kw}
          </span>
        ))}
      </div>

      {/* Footer Metrics & Actions */}
      <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-[11px] text-slate-400 dark:border-slate-800">
        <div className="flex items-center gap-3">
          {engagement.likes !== undefined && <span>❤️ {engagement.likes}</span>}
          {engagement.retweets !== undefined && <span>🔄 {engagement.retweets}</span>}
          {engagement.shares !== undefined && <span>↗️ {engagement.shares}</span>}
          <span>• {fmt.time(createdAt)}</span>
        </div>

        <div className="flex items-center gap-1.5">
          {url ? (
            <a href={url} target="_blank" rel="noreferrer" className="text-xs text-slate-500">
              <T k="common.open" />
            </a>
          ) : null}
          <Button variant="ghost" size="sm" className="text-xs" disabled={busy} onClick={() => flag(false)} title={t('listening.notRelevantHint')}>
            {t('listening.notRelevant')}
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="text-xs"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              setError(null);
              try {
                const result = await listeningApi.sendToInbox(mention.id);
                router.push(`/inbox/${result.conversationId}`);
              } catch (err: any) {
                setError(err.message || 'That mention was not sent to inbox.');
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy ? 'Sending' : 'Send to Inbox'}
          </Button>
        </div>
        {error ? <p className="text-[11px] text-rose-600">{error}</p> : null}
      </div>
    </div>
  );
}
