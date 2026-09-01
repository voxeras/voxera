'use client';

import * as React from 'react';
import { Select } from '../primitives/select';

export interface DateRangePickerProps {
  value: string;
  onChange: (value: string) => void;
  className?: string;
}

export function DateRangePicker({ value, onChange, className }: DateRangePickerProps) {
  const options = [
    { value: '7d', label: 'Last 7 Days' },
    { value: '14d', label: 'Last 14 Days' },
    { value: '30d', label: 'Last 30 Days' },
    { value: '90d', label: 'Last 90 Days' },
    { value: 'year', label: 'Past Year' },
    { value: 'all', label: 'All Time' },
  ];

  return (
    <Select
      value={value}
      onChange={(e: any) => onChange(e.target.value)}
      options={options}
      className={className}
    />
  );
}
