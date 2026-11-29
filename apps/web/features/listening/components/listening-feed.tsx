'use client';

import { useI18n } from '@/lib/i18n/provider';
import * as React from 'react';
import { MentionCard } from './mention-card';
import { Spinner, EmptyState } from '@voxera/ui';
import type { ListeningMention } from '../types/listening.types';

export function ListeningFeed({
  mentions,
  isLoading = false,
}: {
  mentions: ListeningMention[];
  isLoading?: boolean;
}) {
  const { t } = useI18n();
  if (isLoading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Spinner size="lg" color="primary" />
      </div>
    );
  }

  if (mentions.length === 0) {
    return (
      <EmptyState
        title={t('ui.componentsListeningFeed.noMentionsDiscovered')}
        description="No social posts or comments matched your listening query criteria."
      />
    );
  }

  return (
    <div className="space-y-4">
      {mentions.map((mention) => (
        <MentionCard key={mention.id} mention={mention} />
      ))}
    </div>
  );
}
