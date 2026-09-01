'use client';

import * as React from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useAutomation, useAutomationRuns } from '../../../../../features/automations/hooks/use-automations';
import { ExecutionRunsTable } from '../../../../../features/automations/components/execution-runs-table';
import { Spinner, Button } from '@voxera/ui';

export default function AutomationRunsPage() {
  const params = useParams();
  const router = useRouter();
  const automationId = params.automationId as string;

  const { data: rule } = useAutomation(automationId);
  const { data: runs = [], isLoading } = useAutomationRuns(automationId);

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="sm" onClick={() => router.push(`/app/automations/${automationId}`)}>
          ← Back to Rule
        </Button>
        <div>
          <h1 className="text-xl font-black tracking-tight text-slate-900 dark:text-white sm:text-2xl">
            Execution Log: {rule?.name || automationId}
          </h1>
          <p className="text-xs text-slate-500">
            Real-time audit log of all events processed by this automation rule.
          </p>
        </div>
      </div>

      {isLoading ? (
        <div className="flex h-64 items-center justify-center rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <Spinner size="lg" color="primary" />
        </div>
      ) : (
        <ExecutionRunsTable runs={runs} />
      )}
    </div>
  );
}
