'use client';

import * as React from 'react';
import { Badge, EmptyState } from '@voxera/ui';
import type { AutomationExecutionRun } from '../types/automation.types';

export function ExecutionRunsTable({ runs }: { runs: AutomationExecutionRun[] }) {
  if (runs.length === 0) {
    return (
      <EmptyState
        title="No Execution Runs Yet"
        description="This automation rule has not triggered any executions yet."
      />
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs text-slate-600 dark:text-slate-300">
          <thead className="border-b border-slate-100 bg-slate-50/80 font-bold uppercase tracking-wider text-slate-400 dark:border-slate-800 dark:bg-slate-950/40">
            <tr>
              <th className="px-4 py-3">Trigger Event</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Steps</th>
              <th className="px-4 py-3">Duration</th>
              <th className="px-4 py-3 text-right">Executed At</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {runs.map((run) => (
              <tr key={run.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                <td className="px-4 py-3">
                  <span className="font-semibold text-slate-900 dark:text-white truncate max-w-sm block">
                    {run.triggerEvent}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <Badge
                    variant={run.status === 'succeeded' ? 'success' : run.status === 'failed' ? 'error' : 'warning'}
                    size="sm"
                    className="capitalize text-[10px]"
                  >
                    {run.status}
                  </Badge>
                </td>
                <td className="px-4 py-3 font-mono">
                  {run.stepsExecuted} / {run.totalSteps}
                </td>
                <td className="px-4 py-3 font-mono text-slate-500">
                  {run.durationMs} ms
                </td>
                <td className="px-4 py-3 text-right text-slate-400">
                  {new Date(run.createdAt).toLocaleString()}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
