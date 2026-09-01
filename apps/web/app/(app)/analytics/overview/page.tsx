'use client';

import * as React from 'react';
import { useAnalyticsOverview } from '../../../../lib/query/hooks/use-analytics';
import {
  MetricCard,
  ChartContainer,
  LineChart,
  AreaChart,
  DonutChart,
  PerformanceTable,
  AnalyticsFilterBar,
} from '@voxera/ui';

export default function AnalyticsOverviewPage() {
  const [dateRange, setDateRange] = React.useState('30d');
  const [comparison, setComparison] = React.useState('prev_period');
  const [provider, setProvider] = React.useState('all');

  const { data, isLoading } = useAnalyticsOverview({ dateRange, comparison, provider });

  return (
    <div className="space-y-6">
      {/* Filter Bar */}
      <AnalyticsFilterBar
        dateRange={dateRange}
        onDateRangeChange={setDateRange}
        comparison={comparison}
        onComparisonChange={setComparison}
        provider={provider}
        onProviderChange={setProvider}
      />

      {/* Top 4 Primary KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          label="Total Audience"
          value={data?.totalFollowers?.toLocaleString() || '0'}
          change={data?.followersChange}
          isLoading={isLoading}
        />
        <MetricCard
          label="Impressions"
          value={data?.impressions?.toLocaleString() || '0'}
          change={data?.impressionsChange}
          isLoading={isLoading}
        />
        <MetricCard
          label="Total Reach"
          value={data?.reach?.toLocaleString() || '0'}
          change={data?.reachChange}
          isLoading={isLoading}
        />
        <MetricCard
          label="Engagement Rate"
          value={`${data?.engagementRate || 0}%`}
          change={data?.engagementRateChange}
          isLoading={isLoading}
        />
      </div>

      {/* Secondary KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <MetricCard
          label="Total Engagements"
          value={data?.engagement?.toLocaleString() || '0'}
          change={data?.engagementChange}
          isLoading={isLoading}
        />
        <MetricCard
          label="Link Clicks"
          value={data?.clicks?.toLocaleString() || '0'}
          change={data?.clicksChange}
          isLoading={isLoading}
        />
        <MetricCard
          label="Video Views"
          value={data?.videoViews?.toLocaleString() || '0'}
          change={data?.videoViewsChange}
          isLoading={isLoading}
        />
      </div>

      {/* Main Charts Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <ChartContainer
            title="Multi-Platform Growth Trend"
            description="Net audience acquisition across connected social channels"
            isLoading={isLoading}
          >
            {data?.growthTimeline && (
              <LineChart
                categories={data.growthTimeline.categories}
                series={data.growthTimeline.series}
                height={260}
              />
            )}
          </ChartContainer>
        </div>

        <div>
          <ChartContainer
            title="Share of Voice by Channel"
            description="Audience distribution by social network"
            isLoading={isLoading}
          >
            {data?.channelDistribution && (
              <DonutChart
                data={data.channelDistribution}
                centerLabel="Total Reach"
                centerValue="100%"
                size={180}
              />
            )}
          </ChartContainer>
        </div>
      </div>

      {/* Impressions Area Chart & Leaderboard */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <ChartContainer
          title="Impression Trajectory"
          description="Cumulative impressions generated in the selected timeframe"
          isLoading={isLoading}
        >
          {data?.impressionsTimeline && (
            <AreaChart
              categories={data.impressionsTimeline.categories}
              data={data.impressionsTimeline.data}
              height={240}
            />
          )}
        </ChartContainer>

        <div className="space-y-3">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Top Performing Content
          </h3>
          <PerformanceTable rows={data?.topContent || []} />
        </div>
      </div>
    </div>
  );
}
