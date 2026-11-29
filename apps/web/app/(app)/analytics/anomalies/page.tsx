'use client';

import { T } from '@/components/i18n/t';
import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { QueryErrorState } from '@/components/feedback/query-error-state';
import { Button, Badge } from '@voxera/ui';
import { analyticsDashboardsApi } from '@/lib/api/analytics-dashboards';
import { AnalyticsAnomaly } from '@voxera/types';
import { notify } from '@/lib/feedback/notify';
import { fmt } from '../../../../lib/i18n/format';

export default function AnomaliesCenterPage() {
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [loadError, setLoadError] = useState<unknown>(null);
  const [anomalies, setAnomalies] = useState<AnalyticsAnomaly[]>([]);
  const [statusFilter, setStatusFilter] = useState('');

  useEffect(() => {
    loadAnomalies();
  }, [statusFilter]);

  const loadAnomalies = async () => {
    setLoadState('loading');
    try {
      const res = await analyticsDashboardsApi.listAnomalies(statusFilter || undefined);
      if (res) setAnomalies(res);
      setLoadState('ready');
    } catch (err) {
      // Show the failure; never fall back to an empty "nothing here" state.
      setLoadError(err);
      setLoadState('error');
    }
  };

  const handleUpdateStatus = async (anomalyId: string, status: string) => {
    try {
      await analyticsDashboardsApi.updateAnomalyStatus(anomalyId, status);
      await loadAnomalies();
    } catch (err: any) {
      notify.error(err.message || 'Failed to update anomaly status');
    }
  };

  return (
    <div className="max-w-6xl mx-auto p-8 space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-3">
            <Link href="/analytics/dashboards" className="text-sm text-slate-500 hover:text-slate-700 dark:hover:text-slate-300">
              &larr; Analytics Hub
            </Link>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white mt-2"><T k="ui.analyticsAnomalies.anomalyDetectionCenter" /></h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            <T k="ui.analyticsAnomalies.realTimeStatisticalAnomalyAlerts" />
          </p>
        </div>
        <div className="flex gap-2">
          {['', 'detected', 'acknowledged', 'dismissed'].map((st) => (
            <Button
              key={st}
              size="sm"
              variant={statusFilter === st ? 'primary' : 'outline'}
              onClick={() => setStatusFilter(st)}
            >
              {st ? st.toUpperCase() : 'ALL'}
            </Button>
          ))}
        </div>
      </div>

      {/* Anomalies List */}
      <div className="space-y-4">
        {loadState === 'error' ? (
          <QueryErrorState error={loadError} what="anomalies" onRetry={() => loadAnomalies()} />
        ) : loadState === 'loading' ? (
          <p className="py-10 text-center text-sm text-slate-500"><T k="auto.loading" /></p>
        ) : anomalies.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-12 text-center text-slate-500">
            <T k="ui.analyticsAnomalies.noStatisticalAnomaliesDetectedAll" />
          </div>
        ) : (
          anomalies.map((a) => (
            <div
              key={a._id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col md:flex-row justify-between items-start md:items-center gap-4"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Badge variant={a.severity === 'critical' ? 'error' : a.severity === 'warning' ? 'warning' : 'default'}>
                    {a.severity.toUpperCase()}
                  </Badge>
                  <span className="font-semibold text-slate-900 dark:text-white uppercase text-sm">
                    {a.provider} • {a.metric}
                  </span>
                  <span className="text-xs text-slate-400">
                    <T k="ui.analyticsAnomalies.detected" />{' '}{fmt.time(a.detectedAt)}
                  </span>
                </div>
                <div className="text-xs text-slate-600 dark:text-slate-400 flex items-center gap-4 pt-1">
                  <span><T k="ui.analyticsAnomalies.actualValue" />{' '}<strong className="text-slate-900 dark:text-white">{fmt.number(a.actualValue)}</strong></span>
                  <span><T k="ui.analyticsAnomalies.expectedBaseline" />{' '}<strong className="text-slate-900 dark:text-white">{fmt.number(a.expectedValue)}</strong></span>
                  <span><T k="ui.analyticsAnomalies.deviation" />{' '}<strong className={a.deviationPercentage > 0 ? 'text-emerald-500' : 'text-rose-500'}>{a.deviationPercentage > 0 ? `+${a.deviationPercentage}%` : `${a.deviationPercentage}%`}</strong></span>
                  <span><T k="ui.analyticsAnomalies.zScore" />{' '}<strong className="font-mono">{a.zScore}σ</strong></span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {a.status === 'detected' && (
                  <>
                    <Button size="sm" variant="outline" onClick={() => handleUpdateStatus(a._id, 'acknowledged')}>
                      <T k="ui.analyticsAnomalies.acknowledge" />
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => handleUpdateStatus(a._id, 'dismissed')}>
                      <T k="feedback.dismiss" />
                    </Button>
                  </>
                )}
                {a.status !== 'detected' && (
                  <Badge variant="outline">{a.status.toUpperCase()}</Badge>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
