'use client';

import * as React from 'react';
import { Select } from '../primitives/select';

export interface ComparisonSelectorProps {
  value: string;
  onChange: (value: string) => void;
  className?: string;
}

export function ComparisonSelector({ value, onChange, className }: ComparisonSelectorProps) {
  const options = [
    { value: 'prev_period', label: 'vs Previous Period' },
    { value: 'prev_year', label: 'vs Previous Year' },
    { value: 'none', label: 'No Comparison' },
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
