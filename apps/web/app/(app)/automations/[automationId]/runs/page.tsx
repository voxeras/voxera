'use client';

import { T } from '@/components/i18n/t';
import * as React from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useAutomation, useAutomationRuns } from '../../../../../features/automations/hooks/use-automations';
import { ExecutionRunsTable } from '../../../../../features/automations/components/execution-runs-table';
import { Spinner, Button } from '@voxera/ui';
import { EMPTY_LIST } from '@/lib/query/empty';
import { QueryErrorState } from '@/components/feedback/query-error-state';

export default function AutomationRunsPage() {
  const params = useParams();
  const router = useRouter();
  const automationId = params.automationId as string;

  const { data: rule } = useAutomation(automationId);
  const { data: runs = EMPTY_LIST, isLoading, isError: loadFailed, error: loadError, refetch: retryLoad } = useAutomationRuns(automationId);

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="sm" onClick={() => router.push(`/automations/${automationId}`)}>
          ← Back to Rule
        </Button>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
            <T k="ui.automationsAutomationIdRuns.executionLog" />{' '}{rule?.name || automationId}
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-500 dark:text-slate-400">
            <T k="ui.automationsAutomationIdRuns.realTimeAuditLogOf" />
          </p>
        </div>
      </div>

      {loadFailed ? (
        <QueryErrorState error={loadError} what="automation runs" onRetry={() => retryLoad()} />
      ) : isLoading ? (
        <div className="flex h-64 items-center justify-center rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <Spinner size="lg" color="primary" />
        </div>
      ) : (
        <ExecutionRunsTable runs={runs} />
      )}
    </div>
  );
}
