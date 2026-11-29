'use client';

import { T } from '@/components/i18n/t';
import { useI18n } from '@/lib/i18n/provider';
import * as React from 'react';
import { useContentAnalytics, useLatestPostInsights } from '../../../../lib/query/hooks/use-analytics';
import {
  ChartContainer,
  BarChart,
  PerformanceTable,
  AnalyticsFilterBar,
} from '@voxera/ui';
import { fmt } from '../../../../lib/i18n/format';

export default function ContentAnalyticsPage() {
  const { t } = useI18n();
  const [dateRange, setDateRange] = React.useState('30d');
  const [provider, setProvider] = React.useState('all');

  const { data, isLoading } = useContentAnalytics({ dateRange, provider });
  const { data: latestPosts } = useLatestPostInsights({
    provider: provider === 'all' ? undefined : provider,
  });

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
          title={t('ui.analyticsContent.performanceByContentType')}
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
          title={t('ui.analyticsContent.topPerformingHashtags')}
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

      {/* Latest live insights */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <h3 className="mb-3 text-sm font-bold text-slate-900 dark:text-white">
          <T k="ui.analyticsContent.latestPublishedPostResults" />
        </h3>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {(latestPosts?.items || []).length === 0 ? (
            <p className="text-xs text-slate-400"><T k="ui.analyticsContent.noPublishedPostsWithA" /></p>
          ) : (
            (latestPosts?.items || []).map((item) => (
              <div key={item.publicationId} className="rounded-xl bg-slate-50 p-3 text-xs dark:bg-slate-950/40">
                <p className="font-semibold capitalize">{item.provider}</p>
                <p className="mt-1 text-slate-500">{item.contentPreview || 'Post'}</p>
                <p className="mt-2 text-slate-700 dark:text-slate-300">
                  {item.error
                    ? item.error
                    : `${fmt.number(Number(item.insights?.reach || item.insights?.impressions || item.insights?.videoViews || 0))} reach · ${fmt.number(Number(item.insights?.likes || 0))} likes · ${fmt.number(Number(item.insights?.comments || 0))} comments`}
                </p>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Top Post Leaderboard */}
      <div className="space-y-3">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
          <T k="ui.analyticsContent.postEngagementLeaderboard" />
        </h3>
        <PerformanceTable
          rows={
            data?.topPosts?.map((p) => ({
              id: p.id,
              title: p.title,
              subtitle: `Platform: ${p.provider}`,
              metric1: fmt.number(p.metric1),
              metric2: fmt.number(p.metric2),
              metric3: p.metric3,
            })) || []
          }
        />
      </div>
    </div>
  );
}
