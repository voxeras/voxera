'use client';

import * as React from 'react';
import { ChartContainer, LineChart, BarChart, AreaChart, DonutChart } from '@voxera/ui';
import type { ReportBlock } from '../../types/report.types';

export function ChartBlock({ block }: { block: ReportBlock }) {
  const chartType = block.config.chartType || 'line';
  const chartData = block.config.chartData;
  const empty = (
    <p className="py-10 text-center text-sm text-slate-500">This chart has no values from the API. Empty stays empty.</p>
  );

  return (
    <ChartContainer title={block.title} height={260}>
      {chartType === 'line' && (chartData?.categories && chartData?.series ? (
        <LineChart categories={chartData.categories} series={chartData.series} />
      ) : empty)}

      {chartType === 'bar' && (Array.isArray(chartData?.data) && chartData.data.length > 0 ? (
        <BarChart data={chartData.data} />
      ) : empty)}

      {chartType === 'area' && (chartData?.categories && chartData?.data ? (
        <AreaChart categories={chartData.categories} data={chartData.data} />
      ) : empty)}

      {chartType === 'donut' && (Array.isArray(chartData?.data) && chartData.data.length > 0 ? (
        <DonutChart data={chartData.data} />
      ) : empty)}
    </ChartContainer>
  );
}
