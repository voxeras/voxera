'use client';

import { T } from '@/components/i18n/t';
import { useI18n } from '@/lib/i18n/provider';
import * as React from 'react';
import { MetricBlock } from './blocks/metric-block';
import { ChartBlock } from './blocks/chart-block';
import { TableBlock } from './blocks/table-block';
import { TextBlock } from './blocks/text-block';
import { Button } from '@voxera/ui';
import type { ReportSection, ReportBlock } from '../types/report.types';

export interface ReportCanvasProps {
  sections: ReportSection[];
  onRemoveBlock?: (sectionId: string, blockId: string) => void;
  onAddBlock?: (sectionId: string, type: 'metric' | 'chart' | 'table' | 'text') => void;
  isEditable?: boolean;
}

export function ReportCanvas({
  sections,
  onRemoveBlock,
  onAddBlock,
  isEditable = false,
}: ReportCanvasProps) {
  const { t } = useI18n();
  if (sections.length === 0) {
    return (
      <div className="rounded-2xl border-2 border-dashed border-slate-200 p-12 text-center dark:border-slate-800">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
          <T k="ui.componentsReportCanvas.reportCanvasEmpty" />
        </h3>
        <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
          <T k="ui.componentsReportCanvas.addBlocksFromTheSidebar" />
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {sections.map((section) => (
        <div key={section.id} className="space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200 pb-2 dark:border-slate-800">
            <div>
              <h2 className="text-lg font-semibold tracking-tight text-slate-900 dark:text-white">
                <T k={section.title} />
              </h2>
              {section.description && (
                <p className="text-xs text-slate-400"><T k={section.description} /></p>
              )}
            </div>

            {isEditable && onAddBlock && (
              <div className="flex items-center gap-1.5">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onAddBlock(section.id, 'metric')}
                  className="text-xs"
                >
                  + Metric
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onAddBlock(section.id, 'chart')}
                  className="text-xs"
                >
                  + Chart
                </Button>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {section.blocks.map((block: ReportBlock) => (
              <div key={block.id} className="relative group">
                {isEditable && onRemoveBlock && (
                  <button
                    onClick={() => onRemoveBlock(section.id, block.id)}
                    className="absolute -top-2 -right-2 z-10 hidden group-hover:flex h-6 w-6 items-center justify-center rounded-full bg-rose-600 text-white text-[10px] font-bold shadow-md"
                    title={t('ui.componentsReportCanvas.removeBlock')}
                  >
                    ✕
                  </button>
                )}

                {block.type === 'metric' && <MetricBlock block={block} />}
                {block.type === 'chart' && <ChartBlock block={block} />}
                {block.type === 'table' && <TableBlock block={block} />}
                {block.type === 'text' && <TextBlock block={block} />}
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
