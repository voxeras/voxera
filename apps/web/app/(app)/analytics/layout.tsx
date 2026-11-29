'use client';

import { T } from '@/components/i18n/t';
import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@voxera/ui';

export default function AnalyticsLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  const tabs = [
    { href: '/analytics/overview', label: 'Executive Overview' },
    { href: '/analytics/social', label: 'Channel Performance' },
    { href: '/analytics/content', label: 'Content Intelligence' },
    { href: '/analytics/audience', label: 'Audience & Demographics' },
    { href: '/analytics/web-traffic', label: 'Web Traffic (GA4)' },
    { href: '/analytics/dashboards', label: 'Dashboards' },
    { href: '/analytics/anomalies', label: 'Anomalies' },
    { href: '/analytics/benchmarks', label: 'Benchmarks' },
    { href: '/analytics/custom-metrics', label: 'Custom Metrics' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
            <T k="ui.analytics.analyticsIntelligence" />
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-500 dark:text-slate-400">
            <T k="ui.analytics.realTimePerformanceMetricsMulti" />
          </p>
        </div>
      </div>

      {/* Analytics Sub-nav */}
      <div className="flex gap-2 border-b border-slate-200 dark:border-slate-800 pb-2 overflow-x-auto">
        {tabs.map((tab) => {
          const isActive = pathname === tab.href || pathname.startsWith(`${tab.href}/`);
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={cn(
                'whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition',
                isActive
                  ? 'bg-primary-50 text-primary-700 dark:bg-primary-950/50 dark:text-primary-300'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white'
              )}
            >
              <T k={tab.label} />
            </Link>
          );
        })}
      </div>

      <div>{children}</div>
    </div>
  );
}
