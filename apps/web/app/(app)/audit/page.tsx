'use client';

import { useI18n } from '@/lib/i18n/provider';
import { T } from '../../../components/i18n/t';

import * as React from 'react';
import { useAuditLogs } from '../../../lib/query/hooks/use-audit';
import { Badge, Spinner, EmptyState } from '@voxera/ui';
import { Can } from '../../../lib/permissions/can';
import { EMPTY_LIST } from '@/lib/query/empty';
import { QueryErrorState } from '@/components/feedback/query-error-state';

export default function AuditLogsPage() {
  const { t } = useI18n();
  const { data: logs = EMPTY_LIST, isLoading, isError: loadFailed, error: loadError, refetch: retryLoad } = useAuditLogs();

  return (
    <Can permission="audit_logs:read" fallback={<p className="p-8 text-center text-xs text-slate-400"><T k="ui.audit.youDoNotHavePermission" /></p>}>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
            <T k="pages.audit" />
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-500 dark:text-slate-400">
            <T k="ui.audit.immutableSoc2CompliantComplianceLedger" />
          </p>
        </div>

        {loadFailed ? (
        <QueryErrorState error={loadError} what="the audit log" onRetry={() => retryLoad()} />
      ) : isLoading ? (
          <div className="flex h-64 items-center justify-center rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <Spinner size="lg" color="primary" />
          </div>
        ) : logs.length === 0 ? (
          <EmptyState
            title={t('ui.audit.noAuditLogs')}
            description="No administrative security events recorded for this organization."
          />
        ) : (
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-600 dark:text-slate-300">
                <thead className="border-b border-slate-100 bg-slate-50/80 font-bold uppercase tracking-wider text-slate-400 dark:border-slate-800 dark:bg-slate-950/40">
                  <tr>
                    <th className="px-4 py-3"><T k="ui.audit.timestampUtc" /></th>
                    <th className="px-4 py-3"><T k="ui.audit.action" /></th>
                    <th className="px-4 py-3"><T k="ui.audit.actor" /></th>
                    <th className="px-4 py-3"><T k="ui.audit.resource" /></th>
                    <th className="px-4 py-3"><T k="ui.audit.ipAddress" /></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono text-[11px]">
                  {logs.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-3 text-slate-400">
                        {new Date(log.createdAt).toISOString().replace('T', ' ').slice(0, 19)}
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant="outline" size="sm" className="font-bold text-[10px]">
                          {log.action}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-slate-900 dark:text-white font-sans">
                        <span className="font-bold block">{log.actor.name}</span>
                        <span className="text-[10px] text-slate-400 font-mono">{log.actor.email}</span>
                      </td>
                      <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                        {log.resourceType}:{log.resourceId}
                      </td>
                      <td className="px-4 py-3 text-slate-400">
                        {log.actor.ipAddress || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </Can>
  );
}
