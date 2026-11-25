'use client';

import * as React from 'react';
import { Avatar, ProviderBadge, Button } from '@voxera/ui';
import { SentimentBadge } from './sentiment-badge';
import type { ListeningMention } from '../types/listening.types';
import type { SocialProviderType } from '@voxera/types';
import { listeningApi } from '../../../lib/api/listening';
import { useRouter } from 'next/navigation';

export function MentionCard({ mention }: { mention: ListeningMention }) {
  const router = useRouter();
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const { author, provider, content, sentiment, sentimentScore, matchedKeywords, engagement, createdAt, url } =
    mention;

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
              {author.followersCount && ` • ${author.followersCount.toLocaleString()} followers`}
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
        <span className="text-[10px] uppercase font-bold text-slate-400">Matches:</span>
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
          <span>• {new Date(createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
        </div>

        <div className="flex items-center gap-1.5">
          {url ? (
            <a href={url} target="_blank" rel="noreferrer" className="text-xs text-slate-500">
              Open
            </a>
          ) : null}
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
