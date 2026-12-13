'use client';

import { T } from '@/components/i18n/t';
import { useI18n } from '@/lib/i18n/provider';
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
  const { t } = useI18n();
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
            <T k="ui.analyticsAudience.providerLimitation" />
          </Badge>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            <T k="ui.analyticsAudience.demographicIntelligenceNotAvailable" />
          </h3>
          <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">
            <T k="ui.analyticsAudience.theSelectedSocialProviderDoes" />
          </p>
        </div>
      ) : (
        <>
          {/* Follower Growth Trajectory */}
          <ChartContainer
            title={t('ui.analyticsAudience.followerGrowthTrajectory')}
            description={t('audience.netAudienceExpansionOver')}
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
                title={t('ui.analyticsAudience.ageDistribution')}
                description={t('audience.audienceSegmentationByAge')}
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
                title={t('ui.analyticsAudience.genderBreakdown')}
                description={t('audience.audienceGenderDistribution')}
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
                title={t('ui.analyticsAudience.topGeographies')}
                description={t('audience.audienceDistributionByCountry')}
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
              <T k="ui.analyticsAudience.ageGenderAndLocationStay" />
            </p>
          ) : null}
        </>
      )}
    </div>
  );
}
