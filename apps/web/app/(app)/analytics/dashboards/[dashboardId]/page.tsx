'use client';

import { T } from '@/components/i18n/t';
import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Badge } from '@voxera/ui';
import { analyticsDashboardsApi } from '@/lib/api/analytics-dashboards';
import { analyticsApi, type AnalyticsOverviewData } from '@/lib/api/analytics';
import { AnalyticsDashboard } from '@voxera/types';
import { fmt } from '../../../../../lib/i18n/format';

export default function DashboardDetailPage() {
  const params = useParams();
  const dashboardId = params.dashboardId as string;

  const [dashboard, setDashboard] = useState<AnalyticsDashboard | null>(null);
  const [overview, setOverview] = useState<AnalyticsOverviewData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const [res, aggregates] = await Promise.all([
          analyticsDashboardsApi.getDashboard(dashboardId),
          analyticsApi.getOverview().catch(() => null),
        ]);
        if (res) setDashboard(res);
        if (aggregates) setOverview(aggregates);
      } catch {
        // Handled
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [dashboardId]);

  if (loading) {
    return <div className="p-8 text-center text-slate-500"><T k="ui.analyticsDashboardsDashboardId.loadingCustomDashboard" /></div>;
  }

  if (!dashboard) {
    return <div className="p-8 text-center text-slate-500"><T k="ui.analyticsDashboardsDashboardId.dashboardNotFound" /></div>;
  }

  return (
    <div className="max-w-7xl mx-auto p-8 space-y-8">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <div className="flex items-center gap-3">
            <Link href="/analytics/dashboards" className="text-sm text-slate-500 hover:text-slate-700 dark:hover:text-slate-300">
              &larr; All Dashboards
            </Link>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white mt-2">{dashboard.name}</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">{dashboard.description || 'Custom multi-widget intelligence grid.'}</p>
        </div>
        <div className="flex items-center gap-3">
          <Badge variant="primary">{dashboard.visibility.toUpperCase()}</Badge>
        </div>
      </div>

      {/* Widget Grid — hide widgets with no stored series */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {dashboard.widgets
          .map((w, idx) => {
            const series = widgetSeries(w.metrics || [], overview);
            if (!series.length) return null;
            return (
          <div
            key={w.id || idx}
            className={`bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-sm flex flex-col justify-between ${
              w.type === 'time_series_chart' || w.type === 'data_table' ? 'lg:col-span-2' : ''
            }`}
          >
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-semibold text-slate-900 dark:text-white text-base"><T k={w.title} /></h3>
              <Badge variant="outline">{w.type.replace('_', ' ').toUpperCase()}</Badge>
            </div>

            <div className="flex-1 flex flex-col justify-center py-2 gap-2">
              {series.map((row) => (
                <div key={row.label} className="flex items-center justify-between text-sm">
                  <span className="text-slate-500"><T k={row.label} /></span>
                  <span className="font-semibold text-slate-900 dark:text-white">{fmt.number(row.value)}</span>
                </div>
              ))}
            </div>
          </div>
            );
          })}
      </div>
      {dashboard.widgets.every((w) => !widgetSeries(w.metrics || [], overview).length) ? (
        <p className="text-sm text-slate-500"><T k="ui.analyticsDashboardsDashboardId.noStoredOverviewSeriesFor" /></p>
      ) : null}
    </div>
  );
}

function widgetSeries(
  metrics: string[],
  overview: AnalyticsOverviewData | null
): Array<{ label: string; value: number }> {
  if (!overview) return [];
  const lookup: Record<string, number> = {
    reach: overview.reach,
    impressions: overview.impressions,
    engagement: overview.engagement,
    followers: overview.totalFollowers,
    clicks: overview.clicks,
    videoViews: overview.videoViews,
  };
  return metrics
    .map((metric) => ({ label: metric, value: Number(lookup[metric] || 0) }))
    .filter((row) => Number.isFinite(row.value) && row.value > 0);
}
