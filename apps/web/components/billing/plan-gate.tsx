'use client';

import * as React from 'react';
import Link from 'next/link';
import { PLAN_FEATURE_LABELS, minimumPlanFor, getBasePlan, type PlanFeature } from '@voxera/constants';
import { useHasFeature } from '../../lib/query/hooks/use-entitlements';
import { useI18n } from '../../lib/i18n/provider';

/** Full-page explanation shown instead of a feature the plan doesn't include. */
export function UpgradePrompt({ feature, className }: { feature: PlanFeature; className?: string }) {
  const plan = getBasePlan(minimumPlanFor(feature));
  const { t } = useI18n();
  return (
    <div
      role="region"
      aria-label={t('ui.billingPlanGate.upgradeRequired')}
      className={`mx-auto flex max-w-lg flex-col items-center rounded-2xl border border-line bg-card px-8 py-14 text-center ${className || ''}`}
    >
      <div aria-hidden className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-500/10 text-indigo-600">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="4" y="11" width="16" height="10" rx="2" />
          <path d="M8 11V7a4 4 0 0 1 8 0v4" />
        </svg>
      </div>
      <h2 className="text-lg font-semibold text-ink">
        {t('plan.onPlan', { feature: PLAN_FEATURE_LABELS[feature], plan: plan.name })}
      </h2>
      <p className="mt-2 text-sm text-ink/60">{t('plan.notIncluded', { plan: plan.name })}</p>
      <Link
        href="/settings/billing"
        className="mt-6 inline-flex items-center rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
      >
        {t('plan.seePlans')}
      </Link>
    </div>
  );
}

/**
 * Renders children only when the plan includes `feature`. Otherwise shows an upgrade
 * prompt, so gated pages never fire requests that are guaranteed to fail with 403.
 */
export function PlanGate({ feature, children }: { feature: PlanFeature; children: React.ReactNode }) {
  const { allowed, isLoading, isError } = useHasFeature(feature);
  // If we can't tell what the plan includes, show the page: the API still enforces the
  // plan, and the page's own error handling explains any refusal.
  if (isError) return <>{children}</>;
  if (isLoading || allowed === undefined) {
    return <div aria-busy="true" className="min-h-[200px]" />;
  }
  if (!allowed) return <UpgradePrompt feature={feature} className="mt-10" />;
  return <>{children}</>;
}
