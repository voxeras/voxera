'use client';

import * as React from 'react';
import { Badge } from '@voxera/ui';
import type { SentimentType } from '../types/listening.types';

export function SentimentBadge({
  sentiment,
  score,
}: {
  sentiment: SentimentType;
  score?: number;
}) {
  const variant =
    sentiment === 'positive'
      ? 'success'
      : sentiment === 'negative'
      ? 'error'
      : sentiment === 'mixed'
      ? 'warning'
      : 'outline';

  const icon =
    sentiment === 'positive'
      ? '🟢'
      : sentiment === 'negative'
      ? '🔴'
      : sentiment === 'mixed'
      ? '🟡'
      : '⚪';

  return (
    <Badge variant={variant} size="sm" className="capitalize text-[10px] gap-1 font-semibold">
      <span>{icon}</span>
      <span>{sentiment}</span>
      {typeof score === 'number' && (
        <span className="opacity-70 font-mono text-[9px]">
          ({score > 0 ? `+${score.toFixed(2)}` : score.toFixed(2)})
        </span>
      )}
    </Badge>
  );
}
