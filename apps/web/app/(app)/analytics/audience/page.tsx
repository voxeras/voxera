'use client';

import * as React from 'react';
import { useAudienceAnalytics } from '../../../../lib/query/hooks/use-analytics';
import {
  ChartContainer,
  AreaChart,
  BarChart,
  DonutChart,
  Badge,
  AnalyticsFilterBar,
} from '@voxera/ui';

export default function AudienceAnalyticsPage() {
  const [dateRange, setDateRange] = React.useState('30d');
  const [provider, setProvider] = React.useState('all');

  const { data, isLoading } = useAudienceAnalytics({ dateRange, provider });

  const isUnsupported = data?.unsupportedProviders?.includes(provider);

  return (
    <div className="space-y-6">
      <AnalyticsFilterBar
        dateRange={dateRange}
        onDateRangeChange={setDateRange}
        provider={provider}
        onProviderChange={setProvider}
      />

      {isUnsupported ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
          <Badge variant="warning" size="sm" className="mb-2">
            Provider Limitation
          </Badge>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Demographic Intelligence Not Available
          </h3>
          <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">
            The selected social provider does not expose granular follower demographic breakdowns through its official API.
          </p>
        </div>
      ) : (
        <>
          {/* Follower Growth Trajectory */}
          <ChartContainer
            title="Follower Growth Trajectory"
            description="Net audience expansion over time"
            isLoading={isLoading}
          >
            {data?.followerGrowth && (
              <AreaChart
                categories={data.followerGrowth.categories}
                data={data.followerGrowth.data}
                height={240}
              />
            )}
          </ChartContainer>

          {/* Demographics Grid — hide widgets with no stored series */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            {data?.ageDemographics && data.ageDemographics.length > 0 ? (
              <ChartContainer
                title="Age Distribution"
                description="Audience segmentation by age group"
                isLoading={isLoading}
              >
                <BarChart
                  data={data.ageDemographics}
                  orientation="horizontal"
                  valueFormatter={(v) => `${v}%`}
                />
              </ChartContainer>
            ) : null}

            {data?.genderDistribution && data.genderDistribution.length > 0 ? (
              <ChartContainer
                title="Gender Breakdown"
                description="Audience gender distribution"
                isLoading={isLoading}
              >
                <DonutChart
                  data={data.genderDistribution}
                  centerLabel="Identified"
                  centerValue="100%"
                  size={160}
                />
              </ChartContainer>
            ) : null}

            {data?.topLocations && data.topLocations.length > 0 ? (
              <ChartContainer
                title="Top Geographies"
                description="Audience distribution by country"
                isLoading={isLoading}
              >
                <BarChart
                  data={data.topLocations}
                  orientation="horizontal"
                  valueFormatter={(v) => `${v}%`}
                />
              </ChartContainer>
            ) : null}
          </div>
          {!isLoading &&
          !(data?.ageDemographics?.length || data?.genderDistribution?.length || data?.topLocations?.length) ? (
            <p className="text-xs text-slate-400">
              Age, gender, and location stay empty until Meta or YouTube returns those breakdowns on a stored insight.
            </p>
          ) : null}
        </>
      )}
    </div>
  );
}
