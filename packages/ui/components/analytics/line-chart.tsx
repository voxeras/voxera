'use client';

import * as React from 'react';
import { cn } from '../../utils/cn';

export interface LineChartSeries {
  name: string;
  color: string;
  data: number[];
}

export interface LineChartProps {
  categories: string[]; // X-axis labels e.g. ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
  series: LineChartSeries[];
  height?: number;
  showGrid?: boolean;
  showLegend?: boolean;
  valueFormatter?: (val: number) => string;
  className?: string;
}

export function LineChart({
  categories,
  series,
  height = 240,
  showGrid = true,
  showLegend = true,
  valueFormatter = (v) => v.toLocaleString(),
  className,
}: LineChartProps) {
  const [hoveredIdx, setHoveredIdx] = React.useState<number | null>(null);

  const allValues = series.flatMap((s) => s.data);
  const maxValue = Math.max(...allValues, 1);
  const minValue = Math.min(0, ...allValues);
  const range = maxValue - minValue || 1;

  const width = 600;
  const padding = { top: 20, right: 20, bottom: 30, left: 40 };
  const chartWidth = width - padding.left - padding.right;
  const chartHeight = height - padding.top - padding.bottom;

  const getX = (index: number) => {
    if (categories.length <= 1) return padding.left + chartWidth / 2;
    return padding.left + (index / (categories.length - 1)) * chartWidth;
  };

  const getY = (val: number) => {
    return padding.top + chartHeight - ((val - minValue) / range) * chartHeight;
  };

  return (
    <div className={cn('w-full flex flex-col', className)}>
      <div className="relative w-full overflow-hidden">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto overflow-visible select-none"
        >
          {/* Y-Axis Grid Lines */}
          {showGrid && (
            <g className="stroke-slate-100 dark:stroke-slate-800" strokeDasharray="3 3">
              {[0, 0.25, 0.5, 0.75, 1].map((pct, i) => {
                const y = padding.top + chartHeight * (1 - pct);
                const val = minValue + range * pct;
                return (
                  <g key={i}>
                    <line x1={padding.left} y1={y} x2={width - padding.right} y2={y} />
                    <text
                      x={padding.left - 8}
                      y={y + 3}
                      textAnchor="end"
                      className="fill-slate-400 dark:fill-slate-500 text-[9px] font-mono select-none"
                    >
                      {valueFormatter(Math.round(val))}
                    </text>
                  </g>
                );
              })}
            </g>
          )}

          {/* Series Lines */}
          {series.map((s) => {
            const points = s.data
              .map((val, idx) => `${getX(idx)},${getY(val)}`)
              .join(' ');

            return (
              <g key={s.name}>
                <polyline
                  fill="none"
                  stroke={s.color}
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={points}
                  className="transition-all duration-300"
                />

                {/* Data Points */}
                {s.data.map((val, idx) => (
                  <circle
                    key={idx}
                    cx={getX(idx)}
                    cy={getY(val)}
                    r={hoveredIdx === idx ? 5 : 3.5}
                    fill={s.color}
                    className="cursor-pointer transition-all stroke-white dark:stroke-slate-900 stroke-2"
                    onMouseEnter={() => setHoveredIdx(idx)}
                    onMouseLeave={() => setHoveredIdx(null)}
                  />
                ))}
              </g>
            );
          })}

          {/* Hover Vertical Guide */}
          {hoveredIdx !== null && (
            <line
              x1={getX(hoveredIdx)}
              y1={padding.top}
              x2={getX(hoveredIdx)}
              y2={padding.top + chartHeight}
              className="stroke-slate-300 dark:stroke-slate-700"
              strokeDasharray="2 2"
              strokeWidth="1.5"
            />
          )}

          {/* X-Axis Category Labels */}
          {categories.map((cat, idx) => (
            <text
              key={idx}
              x={getX(idx)}
              y={height - 8}
              textAnchor="middle"
              className={cn(
                'text-[10px] select-none font-medium',
                hoveredIdx === idx
                  ? 'fill-slate-900 dark:fill-white font-bold'
                  : 'fill-slate-400 dark:fill-slate-500'
              )}
            >
              {cat}
            </text>
          ))}
        </svg>
      </div>

      {/* Legend & Hover Details */}
      {(showLegend || hoveredIdx !== null) && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-2 text-xs dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-4">
            {series.map((s) => (
              <div key={s.name} className="flex items-center gap-1.5">
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: s.color }}
                />
                <span className="text-slate-600 dark:text-slate-400 font-medium">
                  {s.name}
                </span>
              </div>
            ))}
          </div>

          {hoveredIdx !== null && (
            <div className="flex items-center gap-3 font-semibold text-slate-900 dark:text-white">
              <span className="text-slate-400">{categories[hoveredIdx]}:</span>
              {series.map((s) => (
                <span key={s.name} style={{ color: s.color }}>
                  {valueFormatter(s.data[hoveredIdx])}
                </span>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
