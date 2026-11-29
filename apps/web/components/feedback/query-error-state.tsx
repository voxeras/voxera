'use client';

import * as React from 'react';
import type { PlanFeature } from '@voxera/constants';
import { ApiClientError } from '../../lib/api/errors';
import { isPlanFeatureError } from '../../lib/api/plan-errors';
import { UpgradePrompt } from '../billing/plan-gate';
import { useI18n } from '../../lib/i18n/provider';

/**
 * The one way to show a failed load. Never render an empty list or an "all clear"
 * message when the request actually failed: users must be able to tell "nothing here"
 * apart from "we couldn't check".
 */
export function QueryErrorState({
  error,
  what,
  onRetry,
  className,
}: {
  error: unknown;
  /** Plain words for what failed to load, e.g. "your dashboard". */
  what: string;
  onRetry?: () => void;
  className?: string;
}) {
  const { t } = useI18n();
  if (isPlanFeatureError(error)) {
    const feature = ((error as ApiClientError).details as { feature?: PlanFeature } | undefined)?.feature;
    if (feature) return <UpgradePrompt feature={feature} className={className} />;
  }

  const status = error instanceof ApiClientError ? error.statusCode : undefined;
  const detail =
    status === 0
      ? t('feedback.offline')
      : status === 403
        ? t('feedback.noPermission')
        : error instanceof Error && error.message
          ? error.message
          : t('feedback.serverError');

  return (
    <div
      role="alert"
      className={`flex flex-col items-center rounded-2xl border border-red-200 bg-red-50/60 px-6 py-10 text-center dark:border-red-900/50 dark:bg-red-950/20 ${className || ''}`}
    >
      <p className="text-sm font-semibold text-red-800 dark:text-red-300">{t('feedback.couldNotLoad', { what })}</p>
      <p className="mt-1 text-sm text-red-700/80 dark:text-red-300/80">{detail}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 rounded-xl border border-red-300 bg-white px-3 py-1.5 text-xs font-semibold text-red-800 hover:bg-red-50 dark:border-red-800 dark:bg-transparent dark:text-red-200"
        >
          {t('feedback.tryAgain')}
        </button>
      )}
    </div>
  );
}
