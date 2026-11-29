'use client';

import { useI18n } from '@/lib/i18n/provider';
import { T } from '../../../components/i18n/t';

import * as React from 'react';
import Link from 'next/link';
import { useAutomations } from '../../../features/automations/hooks/use-automations';
import { Button, Badge, Spinner, EmptyState } from '@voxera/ui';
import { EMPTY_LIST } from '@/lib/query/empty';
import { QueryErrorState } from '@/components/feedback/query-error-state';

export default function AutomationsIndexPage() {
  const { t } = useI18n();
  const { data: automations = EMPTY_LIST, isLoading, isError: loadFailed, error: loadError, refetch: retryLoad } = useAutomations();

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
            <T k="pages.automations" />
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-500 dark:text-slate-400">
            <T k="ui.automations.buildEventDrivenRulesTo" />
          </p>
        </div>

        <Link href="/automations/create">
          <Button variant="default" size="sm" className="font-semibold shadow-xs">
            + New Automation Rule
          </Button>
        </Link>
      </div>

      {loadFailed ? (
        <QueryErrorState error={loadError} what="your automations" onRetry={() => retryLoad()} />
      ) : isLoading ? (
        <div className="flex h-64 items-center justify-center rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <Spinner size="lg" color="primary" />
        </div>
      ) : automations.length === 0 ? (
        <EmptyState
          title={t('ui.automations.noAutomationRules')}
          description="Create your first automated workflow to streamline social community operations."
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {automations.map((rule) => (
            <div
              key={rule.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <Badge
                    variant={rule.enabled ? 'success' : 'outline'}
                    size="sm"
                    className="text-[10px]"
                  >
                    {rule.enabled ? 'Active' : 'Paused'}
                  </Badge>
                  <span className="text-[10px] text-slate-400 font-mono">
                    {rule.stats?.runsCount || 0} runs
                  </span>
                </div>

                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    {rule.name}
                  </h3>
                  {rule.description && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 mt-1">
                      <T k={rule.description} />
                    </p>
                  )}
                </div>

                <div className="space-y-1 rounded-xl bg-slate-50 p-3 text-[11px] text-slate-600 dark:bg-slate-950/40 dark:text-slate-300">
                  <div className="flex items-center gap-1.5 font-mono">
                    <span className="font-bold text-primary-600 dark:text-primary-400"><T k="ui.automations.when" /></span>
                    <span className="truncate">{rule.trigger.type}</span>
                  </div>
                  <div className="flex items-center gap-1.5 font-mono">
                    <span className="font-bold text-emerald-600 dark:text-emerald-400"><T k="ui.automations.then" /></span>
                    <span>{rule.actions.length} action(s)</span>
                  </div>
                </div>
              </div>

              <div className="mt-4 flex items-center gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                <Link href={`/automations/${rule.id}`} className="flex-1">
                  <Button variant="default" size="sm" className="w-full text-xs">
                    <T k="ui.automations.view" />
                  </Button>
                </Link>
                <Link href={`/automations/${rule.id}/runs`}>
                  <Button variant="outline" size="sm" className="text-xs">
                    <T k="nav.history" />
                  </Button>
                </Link>
                <Link href={`/automations/${rule.id}/edit`}>
                  <Button variant="outline" size="sm" className="text-xs">
                    <T k="common.edit" />
                  </Button>
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
