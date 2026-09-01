'use client';

import * as React from 'react';
import { useContentAnalytics } from '../../../../lib/query/hooks/use-analytics';
import {
  ChartContainer,
  BarChart,
  PerformanceTable,
  AnalyticsFilterBar,
} from '@voxera/ui';

export default function ContentAnalyticsPage() {
  const [dateRange, setDateRange] = React.useState('30d');
  const [provider, setProvider] = React.useState('all');

  const { data, isLoading } = useContentAnalytics({ dateRange, provider });

  return (
    <div className="space-y-6">
      <AnalyticsFilterBar
        dateRange={dateRange}
        onDateRangeChange={setDateRange}
        provider={provider}
        onProviderChange={setProvider}
      />

      {/* Content Breakdown & Hashtags */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <ChartContainer
          title="Performance by Content Type"
          description="Average engagement score by creative asset format"
          isLoading={isLoading}
        >
          {data?.contentTypeBreakdown && (
            <BarChart
              data={data.contentTypeBreakdown}
              orientation="horizontal"
              valueFormatter={(v) => `${v}% avg`}
            />
          )}
        </ChartContainer>

        <ChartContainer
          title="Top Performing Hashtags"
          description="Total impressions driven by tagged hashtags"
          isLoading={isLoading}
        >
          {data?.hashtagPerformance && (
            <BarChart
              data={data.hashtagPerformance}
              orientation="vertical"
              height={220}
            />
          )}
        </ChartContainer>
      </div>

      {/* Top Post Leaderboard */}
      <div className="space-y-3">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
          Post Engagement Leaderboard
        </h3>
        <PerformanceTable
          rows={
            data?.topPosts?.map((p) => ({
              id: p.id,
              title: p.title,
              subtitle: `Platform: ${p.provider}`,
              metric1: p.metric1.toLocaleString(),
              metric2: p.metric2.toLocaleString(),
              metric3: p.metric3,
            })) || []
          }
        />
      </div>
    </div>
  );
}
