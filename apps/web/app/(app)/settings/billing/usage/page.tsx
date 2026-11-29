'use client';

import { T } from '@/components/i18n/t';
import * as React from 'react';
import Link from 'next/link';
import { useUsageMetrics } from '../../../../../lib/query/hooks/use-billing';
import { planUpgradeMessage } from '../../../../../lib/billing/plan-error';
import { Button, Spinner } from '@voxera/ui';
import { fmt } from '../../../../../lib/i18n/format';

export default function BillingUsagePage() {
  const { data: usage, isLoading, isError, error } = useUsageMetrics();

  const usageItems = [
    { label: 'Workspaces', used: usage?.workspacesUsed || 0, limit: usage?.workspacesLimit || 1 },
    { label: 'Team Members', used: usage?.membersUsed || 0, limit: usage?.membersLimit || 1 },
    { label: 'Social Accounts', used: usage?.socialAccountsUsed || 0, limit: usage?.socialAccountsLimit || 1 },
    { label: 'AI Generation Credits', used: usage?.aiCreditsUsed || 0, limit: usage?.aiCreditsLimit || 1 },
    { label: 'Media Storage (MB)', used: usage?.storageUsedMb || 0, limit: usage?.storageLimitMb || 1 },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/settings/billing">
          <Button variant="ghost" size="sm">
            ← Billing
          </Button>
        </Link>
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-slate-900 dark:text-white">
            <T k="ui.settingsBillingUsage.resourceUsageQuotas" />
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-slate-500 dark:text-slate-400">
            <T k="ui.settingsBillingUsage.realTimeAllocationAndThreshold" />
          </p>
        </div>
      </div>

      {isError ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-200">
          {planUpgradeMessage(error, 'Could not load usage for this organization.')}
        </div>
      ) : isLoading ? (
        <div className="flex h-48 items-center justify-center rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <Spinner size="md" color="primary" />
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-5">
          {usageItems.map((item) => {
            const pct = Math.min(100, Math.round((item.used / item.limit) * 100));
            const over = item.used > item.limit;

            return (
              <div key={item.label} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span className="text-slate-700 dark:text-slate-300">
                    <T k={item.label} />
                    {over ? ' · Over plan' : ''}
                  </span>
                  <span className="font-mono text-slate-900 dark:text-white">
                    {fmt.number(item.used)} / {fmt.number(item.limit)} ({pct}%)
                  </span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      pct > 90 ? 'bg-rose-500' : pct > 75 ? 'bg-amber-500' : 'bg-primary-600'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
