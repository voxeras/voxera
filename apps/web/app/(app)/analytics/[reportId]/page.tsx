'use client';

import * as React from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Button, MetricCard, ChartContainer, LineChart, PerformanceTable } from '@voxera/ui';

export default function AnalyticsReportDetailPage() {
  const params = useParams();
  const router = useRouter();
  const reportId = params.reportId as string;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => router.push('/')}>
            ← Back
          </Button>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
              Report Analysis: {reportId}
            </h1>
            <p className="text-xs text-slate-400">Custom generated intelligence dossier</p>
          </div>
        </div>

        <Button variant="outline" size="sm">
          Export PDF
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <MetricCard label="Audience Impact" value="128.4k" change={14.2} />
        <MetricCard label="Interactions" value="9.2k" change={8.1} />
        <MetricCard label="Conversion Est." value="1.8%" change={-0.3} />
      </div>

      <ChartContainer title="Report Activity Wave" height={260}>
        <LineChart
          categories={['Day 1', 'Day 2', 'Day 3', 'Day 4', 'Day 5', 'Day 6', 'Day 7']}
          series={[{ name: 'Volume', color: '#6366f1', data: [320, 480, 620, 890, 740, 960, 1120] }]}
        />
      </ChartContainer>

      <div className="space-y-3">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
          Itemized Metric Manifest
        </h3>
        <PerformanceTable
          rows={[
            { id: '1', title: 'Campaign Post A', metric1: '24.1k', metric2: '1.8k', metric3: '7.4%' },
            { id: '2', title: 'Campaign Post B', metric1: '19.4k', metric2: '1.2k', metric3: '6.1%' },
          ]}
        />
      </div>
    </div>
  );
}
