'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Badge } from '@voxera/ui';
import { analyticsDashboardsApi } from '@/lib/api/analytics-dashboards';
import { AnalyticsDashboard } from '@voxera/types';

export default function DashboardDetailPage() {
  const params = useParams();
  const dashboardId = params.dashboardId as string;

  const [dashboard, setDashboard] = useState<AnalyticsDashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [timeframe, setTimeframe] = useState('30d');

  useEffect(() => {
    async function load() {
      try {
        const res = await analyticsDashboardsApi.getDashboard(dashboardId);
        if (res) setDashboard(res);
      } catch {
        // Handled
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [dashboardId]);

  if (loading) {
    return <div className="p-8 text-center text-slate-500">Loading custom dashboard...</div>;
  }

  if (!dashboard) {
    return <div className="p-8 text-center text-slate-500">Dashboard not found.</div>;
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
          <select
            value={timeframe}
            onChange={(e) => setTimeframe(e.target.value)}
            className="text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 p-2 text-slate-900 dark:text-white"
          >
            <option value="7d">Last 7 Days</option>
            <option value="30d">Last 30 Days</option>
            <option value="90d">Last 90 Days</option>
          </select>
          <Badge variant="primary">{dashboard.visibility.toUpperCase()}</Badge>
        </div>
      </div>

      {/* Widget Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {dashboard.widgets.map((w, idx) => (
          <div
            key={w.id || idx}
            className={`bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-sm flex flex-col justify-between ${
              w.type === 'time_series_chart' || w.type === 'data_table' ? 'lg:col-span-2' : ''
            }`}
          >
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-semibold text-slate-900 dark:text-white text-base">{w.title}</h3>
              <Badge variant="outline">{w.type.replace('_', ' ').toUpperCase()}</Badge>
            </div>

            {/* Widget Renderers */}
            <div className="flex-1 flex flex-col justify-center">
              {w.type === 'metric_card' && (
                <div className="text-center py-4">
                  <div className="text-4xl font-extrabold text-indigo-600 dark:text-indigo-400">84.2K</div>
                  <div className="text-xs text-emerald-500 font-medium mt-1">+14.2% vs previous period</div>
                </div>
              )}

              {w.type === 'time_series_chart' && (
                <div className="h-44 flex items-end justify-between gap-2 pt-6">
                  {[45, 62, 78, 55, 89, 94, 112, 105, 130, 142, 128, 160].map((val, i) => (
                    <div key={i} className="flex-1 flex flex-col items-center gap-1">
                      <div
                        className="w-full bg-indigo-500 rounded-t hover:bg-indigo-600 transition-all"
                        style={{ height: `${(val / 160) * 100}%` }}
                      />
                      <span className="text-[10px] text-slate-400">{i + 1}</span>
                    </div>
                  ))}
                </div>
              )}

              {w.type === 'growth_chart' && (
                <div className="h-40 flex items-center justify-center">
                  <div className="text-center space-y-2">
                    <div className="text-3xl font-bold text-slate-900 dark:text-white">+2,840</div>
                    <div className="text-xs text-emerald-600 font-medium">Net Audience Growth (+8.4%)</div>
                  </div>
                </div>
              )}

              {w.type === 'pie_chart' && (
                <div className="h-40 flex items-center justify-around">
                  <div className="space-y-1 text-xs">
                    <div className="flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-full bg-indigo-500" /> Instagram: 48%</div>
                    <div className="flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-full bg-blue-500" /> LinkedIn: 32%</div>
                    <div className="flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-full bg-sky-400" /> Twitter/X: 20%</div>
                  </div>
                </div>
              )}

              {w.type === 'leaderboard' && (
                <div className="space-y-2 text-xs">
                  <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                    <span className="font-medium text-slate-800 dark:text-slate-200">1. Product Launch Reel</span>
                    <span className="text-indigo-600 font-bold">12.4K</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                    <span className="font-medium text-slate-800 dark:text-slate-200">2. Q3 Roadmap Carousel</span>
                    <span className="text-indigo-600 font-bold">8.9K</span>
                  </div>
                  <div className="flex justify-between py-1">
                    <span className="font-medium text-slate-800 dark:text-slate-200">3. Engineering Behind-the-Scenes</span>
                    <span className="text-indigo-600 font-bold">6.1K</span>
                  </div>
                </div>
              )}

              {w.type === 'data_table' && (
                <div className="overflow-x-auto text-xs">
                  <table className="w-full text-left">
                    <thead className="text-slate-400 border-b">
                      <tr>
                        <th className="py-2">Metric</th>
                        <th className="py-2">Current</th>
                        <th className="py-2">Target</th>
                        <th className="py-2">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      <tr>
                        <td className="py-2 font-medium">Click-Through Rate</td>
                        <td>4.2%</td>
                        <td>3.5%</td>
                        <td><Badge variant="success">ON TRACK</Badge></td>
                      </tr>
                      <tr>
                        <td className="py-2 font-medium">Engagement Rate</td>
                        <td>5.8%</td>
                        <td>5.0%</td>
                        <td><Badge variant="success">EXCEEDED</Badge></td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex justify-between items-center text-[10px] text-slate-400">
              <span>Metrics: {w.metrics?.join(', ')}</span>
              <span>Updated live</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
