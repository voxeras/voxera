'use client';

import * as React from 'react';
import { ChartContainer, LineChart, BarChart, AreaChart, DonutChart } from '@voxera/ui';
import type { ReportBlock } from '../../types/report.types';

export function ChartBlock({ block }: { block: ReportBlock }) {
  const chartType = block.config.chartType || 'line';

  return (
    <ChartContainer title={block.title} height={260}>
      {chartType === 'line' && (
        <LineChart
          categories={block.config.chartData?.categories || ['Mon', 'Tue', 'Wed', 'Thu', 'Fri']}
          series={
            block.config.chartData?.series || [
              { name: 'Impressions', color: '#6366f1', data: [1200, 2400, 3100, 4800, 6200] },
            ]
          }
        />
      )}

      {chartType === 'bar' && (
        <BarChart
          data={
            block.config.chartData?.data || [
              { label: 'Instagram', value: 4200, color: '#E1306C' },
              { label: 'LinkedIn', value: 3100, color: '#0A66C2' },
              { label: 'X', value: 2400, color: '#1DA1F2' },
            ]
          }
        />
      )}

      {chartType === 'area' && (
        <AreaChart
          categories={block.config.chartData?.categories || ['W1', 'W2', 'W3', 'W4']}
          data={block.config.chartData?.data || [12000, 18000, 26000, 34000]}
        />
      )}

      {chartType === 'donut' && (
        <DonutChart
          data={
            block.config.chartData?.data || [
              { name: 'Direct', value: 45, color: '#6366F1' },
              { name: 'Social', value: 35, color: '#8B5CF6' },
              { name: 'Referral', value: 20, color: '#0EA5E9' },
            ]
          }
          centerLabel="Audience"
          centerValue="100%"
        />
      )}
    </ChartContainer>
  );
}
