'use client';

import * as React from 'react';
import { cn } from '../../utils/cn';

export interface AreaChartProps {
  categories: string[];
  data: number[];
  color?: string;
  gradientId?: string;
  height?: number;
  valueFormatter?: (val: number) => string;
  className?: string;
}

export function AreaChart({
  categories,
  data,
  color = '#6366f1',
  gradientId = 'areaGrad',
  height = 240,
  valueFormatter = (v) => v.toLocaleString(),
  className,
}: AreaChartProps) {
  const [hoveredIdx, setHoveredIdx] = React.useState<number | null>(null);

  const maxValue = Math.max(...data, 1);
  const minValue = 0;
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
    return padding.top + chartHeight - (val / range) * chartHeight;
  };

  const linePoints = data
    .map((val, idx) => `${getX(idx)},${getY(val)}`)
    .join(' ');

  const areaPoints = `
    ${getX(0)},${padding.top + chartHeight}
    ${linePoints}
    ${getX(data.length - 1)},${padding.top + chartHeight}
  `;

  return (
    <div className={cn('w-full flex flex-col', className)}>
      <div className="relative w-full overflow-hidden">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto select-none overflow-visible">
          <defs>
            <linearGradient id={gradientId} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor={color} stopOpacity={0.4} />
              <stop offset="100%" stopColor={color} stopOpacity={0.0} />
            </linearGradient>
          </defs>

          {/* Grid */}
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

          {/* Area Fill */}
          <polygon fill={`url(#${gradientId})`} points={areaPoints} />

          {/* Line */}
          <polyline
            fill="none"
            stroke={color}
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={linePoints}
          />

          {/* Data Points */}
          {data.map((val, idx) => (
            <circle
              key={idx}
              cx={getX(idx)}
              cy={getY(val)}
              r={hoveredIdx === idx ? 5 : 3.5}
              fill={color}
              className="cursor-pointer transition-all stroke-white dark:stroke-slate-900 stroke-2"
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
            />
          ))}

          {/* X Labels */}
          {categories.map((cat, idx) => (
            <text
              key={idx}
              x={getX(idx)}
              y={height - 8}
              textAnchor="middle"
              className="fill-slate-400 dark:fill-slate-500 text-[10px]"
            >
              {cat}
            </text>
          ))}
        </svg>
      </div>

      {hoveredIdx !== null && (
        <div className="mt-2 flex justify-end text-xs font-semibold text-slate-700 dark:text-slate-300">
          <span className="text-slate-400 mr-1.5">{categories[hoveredIdx]}:</span>
          <span style={{ color }}>{valueFormatter(data[hoveredIdx])}</span>
        </div>
      )}
    </div>
  );
}
