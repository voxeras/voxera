'use client';

import { T } from '@/components/i18n/t';
import { useI18n } from '@/lib/i18n/provider';
import * as React from 'react';
import { useSocialAnalytics } from '../../../../lib/query/hooks/use-analytics';
import {
  ChartContainer,
  LineChart,
  Badge,
  AnalyticsFilterBar,
} from '@voxera/ui';
import { fmt } from '../../../../lib/i18n/format';

export default function SocialAnalyticsPage() {
  const { t } = useI18n();
  const [dateRange, setDateRange] = React.useState('30d');
  const [provider, setProvider] = React.useState('all');

  const { data, isLoading } = useSocialAnalytics({ dateRange, provider });

  return (
    <div className="space-y-6">
      <AnalyticsFilterBar
        dateRange={dateRange}
        onDateRangeChange={setDateRange}
        provider={provider}
        onProviderChange={setProvider}
      />

      {/* Provider Comparison Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {data?.providers?.map((p) => (
          <div
            key={p.provider}
            className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:-translate-y-0.5 hover:shadow-card dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                {p.name}
              </span>
              <Badge variant="outline" size="sm" className="capitalize">
                {p.provider}
              </Badge>
            </div>

            <div className="mt-4 space-y-2">
              <div className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
                {fmt.number(p.followers)}
              </div>
              <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-400 border-t border-slate-100 pt-2 dark:border-slate-800">
                <span><T k="ui.analyticsSocial.reach" />{' '}{fmt.number(p.reach)}</span>
                <span className="text-right text-emerald-600 font-semibold font-mono">
                  {p.engagementRate}% ER
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Multi-Channel Trend & Best Time */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <ChartContainer
            title={t('ui.analyticsSocial.channelEngagementVelocity')}
            description="Comparative weekly engagement volumes across connected profiles"
            isLoading={isLoading}
          >
            {data?.timeline && (
              <LineChart
                categories={data.timeline.categories}
                series={data.timeline.series}
                height={260}
              />
            )}
          </ChartContainer>
        </div>

        {(data?.bestPostingTimes?.length ?? 0) > 0 ? (
          <div>
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                <T k="ui.analyticsSocial.optimalPostingSchedule" />
              </h3>
              <p className="text-xs text-slate-400">
                <T k="ui.analyticsSocial.highestEngagementWindowsFromReturned" />
              </p>

              <div className="space-y-2.5">
                {data?.bestPostingTimes?.map((slot, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between rounded-xl bg-slate-50 p-3 text-xs dark:bg-slate-950/40"
                  >
                    <div>
                      <span className="font-bold text-slate-900 dark:text-white block">
                        {slot.day}
                      </span>
                      <span className="text-slate-400">{slot.time}</span>
                    </div>
                    <Badge variant="success" size="sm">
                      {slot.score}% Impact
                    </Badge>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white"><T k="ui.analyticsSocial.postingTimes" /></h3>
            <p className="mt-2 text-xs text-slate-400"><T k="ui.analyticsSocial.notEnoughDataYet" /></p>
          </div>
        )}
      </div>
    </div>
  );
}
