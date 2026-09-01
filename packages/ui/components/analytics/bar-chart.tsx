'use client';

import * as React from 'react';
import { cn } from '../../utils/cn';

export interface BarChartItem {
  label: string;
  value: number;
  color?: string;
  sublabel?: string;
}

export interface BarChartProps {
  data: BarChartItem[];
  orientation?: 'vertical' | 'horizontal';
  height?: number;
  valueFormatter?: (val: number) => string;
  className?: string;
}

export function BarChart({
  data,
  orientation = 'vertical',
  height = 240,
  valueFormatter = (v) => v.toLocaleString(),
  className,
}: BarChartProps) {
  const maxValue = Math.max(...data.map((d) => d.value), 1);

  if (orientation === 'horizontal') {
    return (
      <div className={cn('w-full space-y-3', className)}>
        {data.map((item, idx) => {
          const pct = Math.max(2, (item.value / maxValue) * 100);
          const color = item.color || '#6366f1';

          return (
            <div key={idx} className="space-y-1">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className="truncate text-slate-700 dark:text-slate-300">
                  {item.label}
                </span>
                <span className="text-slate-900 dark:text-white font-mono">
                  {valueFormatter(item.value)}
                </span>
              </div>
              <div className="h-3 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{ width: `${pct}%`, backgroundColor: color }}
                />
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  // Vertical Bar Chart
  const width = 600;
  const padding = { top: 20, right: 20, bottom: 30, left: 40 };
  const chartWidth = width - padding.left - padding.right;
  const chartHeight = height - padding.top - padding.bottom;
  const barWidth = Math.min(40, (chartWidth / (data.length || 1)) * 0.6);

  return (
    <div className={cn('w-full overflow-hidden', className)}>
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto select-none">
        {/* Y Grid Lines */}
        <g className="stroke-slate-100 dark:stroke-slate-800" strokeDasharray="3 3">
          {[0, 0.5, 1].map((pct, i) => {
            const y = padding.top + chartHeight * (1 - pct);
            return (
              <g key={i}>
                <line x1={padding.left} y1={y} x2={width - padding.right} y2={y} />
                <text
                  x={padding.left - 8}
                  y={y + 3}
                  textAnchor="end"
                  className="fill-slate-400 dark:fill-slate-500 text-[9px] font-mono"
                >
                  {valueFormatter(Math.round(maxValue * pct))}
                </text>
              </g>
            );
          })}
        </g>

        {/* Bars */}
        {data.map((item, idx) => {
          const itemHeight = (item.value / maxValue) * chartHeight;
          const x =
            padding.left +
            (idx + 0.5) * (chartWidth / data.length) -
            barWidth / 2;
          const y = padding.top + chartHeight - itemHeight;
          const color = item.color || '#6366f1';

          return (
            <g key={idx} className="group cursor-pointer">
              <rect
                x={x}
                y={y}
                width={barWidth}
                height={itemHeight}
                rx={4}
                fill={color}
                className="transition-all duration-300 hover:opacity-80"
              />
              <text
                x={x + barWidth / 2}
                y={y - 6}
                textAnchor="middle"
                className="fill-slate-700 dark:fill-slate-300 text-[9px] font-bold opacity-0 group-hover:opacity-100 transition-opacity"
              >
                {valueFormatter(item.value)}
              </text>
              <text
                x={x + barWidth / 2}
                y={height - 8}
                textAnchor="middle"
                className="fill-slate-400 dark:fill-slate-500 text-[10px] truncate"
              >
                {item.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
