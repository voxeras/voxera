'use client';

import * as React from 'react';
import { DateRangePicker } from './date-range-picker';
import { ComparisonSelector } from './comparison-selector';
import { Select } from '../primitives/select';
import { cn } from '../../utils/cn';

export interface AnalyticsFilterBarProps {
  dateRange: string;
  onDateRangeChange: (range: string) => void;
  comparison?: string;
  onComparisonChange?: (comp: string) => void;
  provider?: string;
  onProviderChange?: (provider: string) => void;
  className?: string;
}

export function AnalyticsFilterBar({
  dateRange,
  onDateRangeChange,
  comparison = 'prev_period',
  onComparisonChange,
  provider = 'all',
  onProviderChange,
  className,
}: AnalyticsFilterBarProps) {
  const providerOptions = [
    { value: 'all', label: 'All Platforms' },
    { value: 'instagram', label: 'Instagram' },
    { value: 'facebook', label: 'Facebook' },
    { value: 'linkedin', label: 'LinkedIn' },
    { value: 'twitter', label: 'X (Twitter)' },
    { value: 'youtube', label: 'YouTube' },
    { value: 'tiktok', label: 'TikTok' },
    { value: 'pinterest', label: 'Pinterest' },
  ];

  return (
    <div
      className={cn(
        'flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900',
        className
      )}
    >
      <div className="flex flex-wrap items-center gap-2.5">
        <DateRangePicker value={dateRange} onChange={onDateRangeChange} className="w-36" />
        {onComparisonChange && (
          <ComparisonSelector
            value={comparison}
            onChange={onComparisonChange}
            className="w-44"
          />
        )}
      </div>

      {onProviderChange && (
        <div className="flex items-center gap-2">
          <Select
            value={provider}
            onChange={(e: any) => onProviderChange(e.target.value)}
            options={providerOptions}
            className="w-40"
          />
        </div>
      )}
    </div>
  );
}
