'use client';

import * as React from 'react';
import { cn } from '../../utils/cn';

export interface DonutChartItem {
  name: string;
  value: number;
  color: string;
}

export interface DonutChartProps {
  data: DonutChartItem[];
  centerLabel?: string;
  centerValue?: string | number;
  size?: number;
  thickness?: number;
  valueFormatter?: (val: number) => string;
  className?: string;
}

export function DonutChart({
  data,
  centerLabel,
  centerValue,
  size = 200,
  thickness = 24,
  valueFormatter = (v) => v.toLocaleString(),
  className,
}: DonutChartProps) {
  const total = data.reduce((acc, item) => acc + item.value, 0) || 1;
  const radius = (size - thickness) / 2;
  const circumference = 2 * Math.PI * radius;

  let accumulatedPct = 0;

  return (
    <div className={cn('flex flex-col items-center gap-4 sm:flex-row sm:justify-around', className)}>
      <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="transparent"
            stroke="currentColor"
            strokeWidth={thickness}
            className="text-slate-100 dark:text-slate-800"
          />

          {data.map((item, idx) => {
            const pct = item.value / total;
            const strokeDasharray = `${pct * circumference} ${circumference}`;
            const strokeDashoffset = -accumulatedPct * circumference;
            accumulatedPct += pct;

            return (
              <circle
                key={idx}
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="transparent"
                stroke={item.color}
                strokeWidth={thickness}
                strokeDasharray={strokeDasharray}
                strokeDashoffset={strokeDashoffset}
                className="transition-all duration-500"
              />
            );
          })}
        </svg>

        {/* Center label/value */}
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          {centerValue !== undefined && (
            <span className="text-lg font-black tracking-tight text-slate-900 dark:text-white">
              {centerValue}
            </span>
          )}
          {centerLabel && (
            <span className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
              {centerLabel}
            </span>
          )}
        </div>
      </div>

      {/* Legend list */}
      <div className="space-y-1.5 min-w-[140px]">
        {data.map((item, idx) => (
          <div key={idx} className="flex items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-1.5 truncate">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: item.color }}
              />
              <span className="truncate text-slate-600 dark:text-slate-400">
                {item.name}
              </span>
            </div>
            <span className="font-bold text-slate-900 dark:text-white font-mono">
              {valueFormatter(item.value)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
