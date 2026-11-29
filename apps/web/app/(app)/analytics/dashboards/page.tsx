'use client';

import { T } from '@/components/i18n/t';
import { useI18n } from '@/lib/i18n/provider';
import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { QueryErrorState } from '@/components/feedback/query-error-state';
import { Button, Input, Badge } from '@voxera/ui';
import { analyticsDashboardsApi } from '@/lib/api/analytics-dashboards';
import { AnalyticsDashboard } from '@voxera/types';
import { confirmAction, notify } from '@/lib/feedback/notify';

export default function DashboardsListPage() {
  const { t } = useI18n();
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [loadError, setLoadError] = useState<unknown>(null);
  const [dashboards, setDashboards] = useState<AnalyticsDashboard[]>([]);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadDashboards();
  }, []);

  const loadDashboards = async () => {
    setLoadState('loading');
    try {
      const res = await analyticsDashboardsApi.listDashboards();
      if (res) setDashboards(res);
      setLoadState('ready');
    } catch (err) {
      // Show the failure; never fall back to an empty "nothing here" state.
      setLoadError(err);
      setLoadState('error');
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name) return;

    setLoading(true);
    try {
      const defaultWidgets: any[] = [
        { id: 'w-1', title: 'Total Reach & Impressions', type: 'time_series_chart', metrics: ['reach', 'impressions'] },
        { id: 'w-2', title: 'Top Engagement Rate', type: 'metric_card', metrics: ['engagement'] },
        { id: 'w-3', title: 'Audience Growth Rate', type: 'growth_chart', metrics: ['followers'] },
        { id: 'w-4', title: 'Cross-Platform Breakdown', type: 'pie_chart', metrics: ['engagement'] },
      ];

      await analyticsDashboardsApi.createDashboard({
        name,
        description,
        widgets: defaultWidgets,
        visibility: 'workspace',
      });

      setName('');
      setDescription('');
      setShowCreateModal(false);
      await loadDashboards();
    } catch (err: any) {
      notify.error(err.message || 'Failed to create dashboard');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (dashboardId: string) => {
    if (!(await confirmAction('Are you sure you want to delete this custom dashboard?'))) return;
    try {
      await analyticsDashboardsApi.deleteDashboard(dashboardId);
      await loadDashboards();
    } catch (err: any) {
      notify.error(err.message || 'Failed to delete dashboard');
    }
  };

  return (
    <div className="max-w-6xl mx-auto p-8 space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white"><T k="ui.analyticsDashboards.customAnalyticsDashboards" /></h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            <T k="ui.analyticsDashboards.buildAndCustomizeMultiDimensional" />
          </p>
        </div>
        <div className="flex gap-2">
          <Link href="/analytics/custom-metrics">
            <Button variant="outline"><T k="ui.analyticsDashboards.customMetrics" /></Button>
          </Link>
          <Link href="/analytics/anomalies">
            <Button variant="outline"><T k="ui.analyticsDashboards.anomalies" /></Button>
          </Link>
          <Link href="/analytics/benchmarks">
            <Button variant="outline"><T k="ui.analyticsDashboards.benchmarks" /></Button>
          </Link>
          <Button variant="primary" onClick={() => setShowCreateModal(true)}>
            + New Dashboard
          </Button>
        </div>
      </div>

      {/* Create Modal */}
      {showCreateModal && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white"><T k="ui.analyticsDashboards.createCustomDashboard" /></h2>
          <form onSubmit={handleCreate} className="space-y-4">
            <Input
              label={t('ui.analyticsDashboards.dashboardName')}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t('ui.analyticsDashboards.eGExecutivePerformanceRoi')}
              fullWidth
            />
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                <T k="ui.analyticsCustomMetrics.descriptionOptional" />
              </label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={t('ui.analyticsDashboards.highLevelVisibilityIntoCampaign')}
                rows={2}
                className="w-full text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 p-2.5 text-slate-900 dark:text-white"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" type="button" onClick={() => setShowCreateModal(false)}><T k="feedback.cancel" /></Button>
              <Button variant="primary" type="submit" isLoading={loading}><T k="ui.analyticsDashboards.createDashboard" /></Button>
            </div>
          </form>
        </div>
      )}

      {/* Dashboards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {loadState === 'error' ? (
          <QueryErrorState error={loadError} what="dashboards" onRetry={() => loadDashboards()} />
        ) : loadState === 'loading' ? (
          <p className="py-10 text-center text-sm text-slate-500"><T k="auto.loading" /></p>
        ) : dashboards.length === 0 ? (
          <div className="col-span-3 p-12 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-center text-slate-500">
            <T k="ui.analyticsDashboards.noCustomDashboardsCreatedYet" />
          </div>
        ) : (
          dashboards.map((d) => (
            <div
              key={d._id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col justify-between hover:border-slate-300 dark:hover:border-slate-700 transition-all"
            >
              <div>
                <div className="flex justify-between items-start mb-3">
                  <Badge variant="primary">{d.visibility.toUpperCase()}</Badge>
                  <span className="text-xs text-slate-400">{d.widgets?.length || 0}{' '}<T k="ui.analyticsDashboards.widgets" /></span>
                </div>
                <h3 className="font-semibold text-slate-900 dark:text-white text-lg">{d.name}</h3>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">
                  {d.description || 'Custom multi-channel analytics view.'}
                </p>
              </div>

              <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800 flex justify-between items-center">
                <Link href={`/analytics/dashboards/${d._id}`}>
                  <Button size="sm" variant="primary"><T k="ui.analyticsDashboards.openDashboardRarr" /></Button>
                </Link>
                <Button size="sm" variant="ghost" onClick={() => handleDelete(d._id)}>
                  <T k="common.delete" />
                </Button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
