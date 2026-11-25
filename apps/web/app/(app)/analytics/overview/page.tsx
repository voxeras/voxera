'use client';

import * as React from 'react';
import { useAnalyticsOverview, useLatestPostInsights } from '../../../../lib/query/hooks/use-analytics';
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
  const { data: latestPosts, isLoading: latestLoading } = useLatestPostInsights({
    provider: provider === 'all' ? undefined : provider,
  });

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
          {data?.growthTimeline?.series?.some((series) => series.data?.some((value) => value > 0)) ? (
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
          ) : null}
        </div>

        <div>
          {data?.channelDistribution?.some((row) => row.value > 0) ? (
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
          ) : null}
        </div>
      </div>

      {/* Impressions Area Chart & Leaderboard */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {data?.impressionsTimeline?.data?.some((value) => value > 0) ? (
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
        ) : null}

        <div className="space-y-3">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Latest published post insights
          </h3>
          {latestLoading ? (
            <p className="text-xs text-slate-400">Fetching live Facebook, Instagram, and YouTube metrics…</p>
          ) : (
            <div className="space-y-2">
              {(latestPosts?.items || []).length === 0 ? (
                <p className="text-xs text-slate-400">
                  Publish to Facebook, Instagram, or YouTube, then reconnect those channels if they were linked before this update.
                </p>
              ) : (
                (latestPosts?.items || []).map((item) => (
                  <div
                    key={item.publicationId}
                    className="rounded-xl border border-slate-200 bg-white p-3 text-xs dark:border-slate-800 dark:bg-slate-900"
                  >
                    <p className="font-semibold capitalize text-slate-800 dark:text-slate-100">
                      {item.provider}
                    </p>
                    <p className="mt-1 text-slate-500">{item.contentPreview || 'Published post'}</p>
                    {item.error ? (
                      <p className="mt-2 text-rose-500">{item.error}</p>
                    ) : (
                      <div className="mt-2 grid grid-cols-3 gap-2 text-slate-600 dark:text-slate-300">
                        <span>Impr. {(item.insights?.impressions || 0).toLocaleString()}</span>
                        <span>Eng. {(item.insights?.engagements || 0).toLocaleString()}</span>
                        <span>Views {(item.insights?.videoViews || 0).toLocaleString()}</span>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          )}
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Top Performing Content
          </h3>
          <PerformanceTable rows={data?.topContent || []} />
        </div>
      </div>
    </div>
  );
}
