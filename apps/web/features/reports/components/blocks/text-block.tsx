'use client';

import * as React from 'react';
import type { ReportBlock } from '../../types/report.types';

export function TextBlock({ block }: { block: ReportBlock }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-2">
      <h4 className="text-sm font-bold text-slate-900 dark:text-white">
        {block.title}
      </h4>
      <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
        {block.config.textContent ||
          'Executive summary commentary: Performance across key audience cohorts grew steadily over this reporting cycle. Highest return on engagement was observed on video and carousel formats.'}
      </p>
    </div>
  );
}
