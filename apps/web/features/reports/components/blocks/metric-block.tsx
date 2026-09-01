'use client';

import * as React from 'react';
import { MetricCard } from '@voxera/ui';
import type { ReportBlock } from '../../types/report.types';

export function MetricBlock({ block }: { block: ReportBlock }) {
  return (
    <MetricCard
      label={block.config.metricLabel || block.title}
      value={block.config.metricValue || '148,200'}
      change={block.config.metricChange}
    />
  );
}
