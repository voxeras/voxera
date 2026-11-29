'use client';

import { T } from '@/components/i18n/t';
import { useI18n } from '@/lib/i18n/provider';
import * as React from 'react';
import Link from 'next/link';
import { useListeningAlerts } from '../../../../features/listening/hooks/use-listening';
import { AlertRuleBuilder } from '../../../../features/listening/components/alert-rule-builder';
import { Button, Badge, Spinner, EmptyState } from '@voxera/ui';
import { EMPTY_LIST } from '@/lib/query/empty';
import { QueryErrorState } from '@/components/feedback/query-error-state';

export default function ListeningAlertsPage() {
  const { t } = useI18n();
  const { data: alerts = EMPTY_LIST, isLoading, isError: loadFailed, error: loadError, refetch: retryLoad } = useListeningAlerts();
  const [showCreate, setShowCreate] = React.useState(false);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Link href="/listening">
            <Button variant="ghost" size="sm">
              ← Back to Feed
            </Button>
          </Link>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
              <T k="ui.listeningAlerts.listeningSpikeAlerts" />
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-slate-500 dark:text-slate-400">
              <T k="ui.listeningAlerts.configureAutomatedNotificationsOnVolume" />
            </p>
          </div>
        </div>

        <Button
          variant="default"
          size="sm"
          onClick={() => setShowCreate((prev) => !prev)}
          className="font-semibold shadow-xs"
        >
          {showCreate ? 'Close Form' : '+ New Alert Rule'}
        </Button>
      </div>

      {showCreate && <AlertRuleBuilder />}

      {loadFailed ? (
        <QueryErrorState error={loadError} what="your alert rules" onRetry={() => retryLoad()} />
      ) : isLoading ? (
        <div className="flex h-64 items-center justify-center rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <Spinner size="lg" color="primary" />
        </div>
      ) : alerts.length === 0 ? (
        <EmptyState
          title={t('ui.listeningAlerts.noSpikeAlertsConfigured')}
          description="Create threshold rules to get notified immediately when brand crises or viral opportunities emerge."
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {alerts.map((alert) => (
            <div
              key={alert.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-3"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Badge variant={alert.enabled ? 'success' : 'outline'} size="sm">
                    {alert.enabled ? 'Active' : 'Paused'}
                  </Badge>
                  <span className="text-[10px] text-slate-400 font-mono">
                    <T k="ui.listeningAlerts.stream" />{' '}{alert.streamName}
                  </span>
                </div>

                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  {alert.name}
                </h3>

                <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-600 dark:bg-slate-950/40 dark:text-slate-300 space-y-1 font-mono">
                  <div><T k="ui.listeningAlerts.type" />{' '}{alert.thresholdType}</div>
                  <div>Threshold: &gt; {alert.thresholdValue}</div>
                  <div><T k="ui.listeningAlerts.channels" />{' '}{alert.channels.join(', ')}</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
