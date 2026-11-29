'use client';

import { T } from '@/components/i18n/t';
import { useI18n } from '@/lib/i18n/provider';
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
import { fmt } from '../../../../lib/i18n/format';

export default function AnalyticsOverviewPage() {
  const { t } = useI18n();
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
          label={t('ui.analyticsOverview.totalAudience')}
          value={fmt.number(data?.totalFollowers) || '0'}
          change={data?.followersChange}
          isLoading={isLoading}
        />
        <MetricCard
          label={t('ads.impressions')}
          value={fmt.number(data?.impressions) || '0'}
          change={data?.impressionsChange}
          isLoading={isLoading}
        />
        <MetricCard
          label={t('ui.analyticsOverview.totalReach')}
          value={fmt.number(data?.reach) || '0'}
          change={data?.reachChange}
          isLoading={isLoading}
        />
        <MetricCard
          label={t('ui.analyticsOverview.engagementRate')}
          value={`${data?.engagementRate || 0}%`}
          change={data?.engagementRateChange}
          isLoading={isLoading}
        />
      </div>

      {/* Secondary KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <MetricCard
          label={t('ui.analyticsOverview.totalEngagements')}
          value={fmt.number(data?.engagement) || '0'}
          change={data?.engagementChange}
          isLoading={isLoading}
        />
        <MetricCard
          label={t('ui.analyticsOverview.linkClicks')}
          value={fmt.number(data?.clicks) || '0'}
          change={data?.clicksChange}
          isLoading={isLoading}
        />
        <MetricCard
          label={t('ui.analyticsOverview.videoViews')}
          value={fmt.number(data?.videoViews) || '0'}
          change={data?.videoViewsChange}
          isLoading={isLoading}
        />
      </div>

      {/* Main Charts Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          {data?.growthTimeline?.series?.some((series) => series.data?.some((value) => value > 0)) ? (
          <ChartContainer
            title={t('ui.analyticsOverview.multiPlatformGrowthTrend')}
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
            title={t('ui.analyticsOverview.shareOfVoiceByChannel')}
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
          title={t('ui.analyticsOverview.impressionTrajectory')}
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
            <T k="ui.analyticsOverview.latestPublishedPostInsights" />
          </h3>
          {latestLoading ? (
            <p className="text-xs text-slate-400"><T k="ui.analyticsOverview.fetchingLiveFacebookInstagramAnd" /></p>
          ) : (
            <div className="space-y-2">
              {(latestPosts?.items || []).length === 0 ? (
                <p className="text-xs text-slate-400">
                  <T k="ui.analyticsOverview.publishToFacebookInstagramOr" />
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
                        <span>Impr. {fmt.number(item.insights?.impressions || 0)}</span>
                        <span>Eng. {fmt.number(item.insights?.engagements || 0)}</span>
                        <span><T k="ui.analyticsBenchmarks.views" />{' '}{fmt.number(item.insights?.videoViews || 0)}</span>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          )}
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            <T k="ui.analyticsOverview.topPerformingContent" />
          </h3>
          <PerformanceTable rows={data?.topContent || []} />
        </div>
      </div>
    </div>
  );
}
