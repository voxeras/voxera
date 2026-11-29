'use client';

import { T } from '@/components/i18n/t';
import { useI18n } from '@/lib/i18n/provider';
import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { QueryErrorState } from '@/components/feedback/query-error-state';
import { Button, Input, Badge } from '@voxera/ui';
import { analyticsDashboardsApi } from '@/lib/api/analytics-dashboards';
import { CustomMetricDefinition } from '@voxera/types';
import { confirmAction, notify } from '@/lib/feedback/notify';

export default function CustomMetricsPage() {
  const { t } = useI18n();
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [loadError, setLoadError] = useState<unknown>(null);
  const [metrics, setMetrics] = useState<CustomMetricDefinition[]>([]);
  const [name, setName] = useState('');
  const [key, setKey] = useState('');
  const [formula, setFormula] = useState('(engagement / reach) * 100');
  const [format, setFormat] = useState<'percentage' | 'number' | 'currency'>('percentage');
  const [description, setDescription] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadMetrics();
  }, []);

  const loadMetrics = async () => {
    setLoadState('loading');
    try {
      const res = await analyticsDashboardsApi.listCustomMetrics();
      if (res) setMetrics(res);
      setLoadState('ready');
    } catch (err) {
      // Show the failure; never fall back to an empty "nothing here" state.
      setLoadError(err);
      setLoadState('error');
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !key || !formula) return;

    setLoading(true);
    try {
      await analyticsDashboardsApi.createCustomMetric({
        name,
        key,
        formula,
        format,
        description,
      });
      setName('');
      setKey('');
      setShowModal(false);
      await loadMetrics();
    } catch (err: any) {
      notify.error(err.message || 'Failed to create custom metric. Check formula syntax.');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (metricId: string) => {
    if (!(await confirmAction('Are you sure you want to delete this custom metric?'))) return;
    try {
      await analyticsDashboardsApi.deleteCustomMetric(metricId);
      await loadMetrics();
    } catch (err: any) {
      notify.error(err.message || 'Failed to delete metric');
    }
  };

  return (
    <div className="max-w-4xl mx-auto p-8 space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-3">
            <Link href="/analytics/dashboards" className="text-sm text-slate-500 hover:text-slate-700 dark:hover:text-slate-300">
              &larr; Analytics Hub
            </Link>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white mt-2"><T k="ui.analyticsCustomMetrics.customComputedMetrics" /></h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            <T k="ui.analyticsCustomMetrics.createCustomizedMathematicalMetricsEvalu" />
          </p>
        </div>
        <Button variant="primary" onClick={() => setShowModal(true)}>
          + New Custom Metric
        </Button>
      </div>

      {/* Create Modal/Box */}
      {showModal && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white"><T k="ui.analyticsCustomMetrics.defineCustomFormula" /></h2>
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <Input
                label={t('ui.analyticsCustomMetrics.metricName')}
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (!key) setKey(e.target.value.toLowerCase().replace(/[^a-z0-9]/g, '-'));
                }}
                placeholder={t('ui.analyticsCustomMetrics.eGTrueEngagementRate')}
                fullWidth
              />
              <Input
                label={t('ui.analyticsCustomMetrics.metricKeyIdentifier')}
                value={key}
                onChange={(e) => setKey(e.target.value)}
                placeholder="true-engagement-rate"
                fullWidth
              />
            </div>

            <div>
              <Input
                label={t('ui.analyticsCustomMetrics.mathematicalFormula')}
                value={formula}
                onChange={(e) => setFormula(e.target.value)}
                placeholder={t('ui.analyticsCustomMetrics.engagementReach100')}
                fullWidth
              />
              <p className="text-xs text-slate-400 mt-1 font-mono">
                <T k="ui.analyticsCustomMetrics.availableVariablesImpressionsReachEngage" />
              </p>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                  <T k="ui.analyticsCustomMetrics.displayFormat" />
                </label>
                <select
                  value={format}
                  onChange={(e) => setFormat(e.target.value as any)}
                  className="w-full text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 p-2.5 text-slate-900 dark:text-white"
                >
                  <option value="percentage"><T k="ui.analyticsCustomMetrics.percentage" /></option>
                  <option value="number"><T k="ui.analyticsCustomMetrics.numericDecimal123" /></option>
                  <option value="currency"><T k="ui.analyticsCustomMetrics.currency" /></option>
                </select>
              </div>
              <Input
                label={t('ui.analyticsCustomMetrics.descriptionOptional')}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={t('ui.analyticsCustomMetrics.calculatedEngagementPerReachedUnique')}
                fullWidth
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" type="button" onClick={() => setShowModal(false)}><T k="feedback.cancel" /></Button>
              <Button variant="primary" type="submit" isLoading={loading}><T k="ui.analyticsCustomMetrics.saveMetric" /></Button>
            </div>
          </form>
        </div>
      )}

      {/* Metrics Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800 text-slate-500">
            <tr>
              <th className="p-4 font-medium"><T k="ui.analyticsCustomMetrics.metricName" /></th>
              <th className="p-4 font-medium"><T k="ui.analyticsCustomMetrics.key" /></th>
              <th className="p-4 font-medium"><T k="ui.analyticsCustomMetrics.formula" /></th>
              <th className="p-4 font-medium"><T k="ui.analyticsCustomMetrics.format" /></th>
              <th className="p-4 font-medium text-right"><T k="cmd.actions" /></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
            {loadState === 'error' ? (
              <tr>
                <td colSpan={5} className="p-4">
                  <QueryErrorState error={loadError} what="custom metrics" onRetry={() => loadMetrics()} />
                </td>
              </tr>
            ) : loadState === 'loading' ? (
              <tr>
                <td colSpan={5}>
                  <span className="py-10 text-center text-sm text-slate-500"><T k="auto.loading" /></span>
                </td>
              </tr>
            ) : metrics.length === 0 ? (
              <tr>
                <td colSpan={5} className="p-8 text-center text-slate-500">
                  <T k="ui.analyticsCustomMetrics.noCustomFormulasCreatedYet" />
                </td>
              </tr>
            ) : (
              metrics.map((m) => (
                <tr key={m._id}>
                  <td className="p-4 font-semibold text-slate-900 dark:text-white">{m.name}</td>
                  <td className="p-4 font-mono text-xs text-slate-500">{m.key}</td>
                  <td className="p-4 font-mono text-xs text-indigo-600 dark:text-indigo-400 bg-indigo-50/50 dark:bg-indigo-950/30 px-2 py-1 rounded">
                    {m.formula}
                  </td>
                  <td className="p-4">
                    <Badge variant="outline">{m.format.toUpperCase()}</Badge>
                  </td>
                  <td className="p-4 text-right">
                    <Button size="sm" variant="ghost" onClick={() => handleDelete(m._id)}>
                      <T k="common.delete" />
                    </Button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
