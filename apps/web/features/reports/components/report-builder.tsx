'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { ReportSidebar } from './report-sidebar';
import { ReportCanvas } from './report-canvas';
import { useCreateReport, useUpdateReport } from '../hooks/use-reports';
import type { ReportDocument, ReportSection } from '../types/report.types';

export interface ReportBuilderProps {
  initialReport?: ReportDocument;
}

export function ReportBuilder({ initialReport }: ReportBuilderProps) {
  const router = useRouter();
  const createMutation = useCreateReport();
  const updateMutation = useUpdateReport();

  const [title, setTitle] = React.useState(initialReport?.title || 'New Performance Dossier');
  const [dateRange, setDateRange] = React.useState(initialReport?.dateRange || '30d');
  const [sections, setSections] = React.useState<ReportSection[]>(
    initialReport?.sections || [
      {
        id: 'sec-default',
        title: 'Executive Highlights',
        description: 'Key performance milestones and core growth indicators',
        blocks: [
          {
            id: 'b-1',
            type: 'metric',
            title: 'Audience Growth',
            config: { metricLabel: 'Total Followers', metricValue: '148,200', metricChange: 5.4 },
          },
          {
            id: 'b-2',
            type: 'chart',
            title: 'Growth Wave',
            config: {
              chartType: 'line',
              chartData: {
                categories: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
                series: [{ name: 'Growth', color: '#6366f1', data: [120, 240, 310, 480, 520, 680, 890] }],
              },
            },
          },
        ],
      },
    ]
  );

  const handleAddSection = (sectionTitle: string) => {
    setSections((prev) => [
      ...prev,
      {
        id: `sec-${Date.now()}`,
        title: sectionTitle,
        blocks: [],
      },
    ]);
  };

  const handleAddBlock = (sectionId: string, type: 'metric' | 'chart' | 'table' | 'text') => {
    setSections((prev) =>
      prev.map((sec) => {
        if (sec.id !== sectionId) return sec;
        return {
          ...sec,
          blocks: [
            ...sec.blocks,
            {
              id: `blk-${Date.now()}`,
              type,
              title: `${type.toUpperCase()} Module`,
              config: {},
            },
          ],
        };
      })
    );
  };

  const handleRemoveBlock = (sectionId: string, blockId: string) => {
    setSections((prev) =>
      prev.map((sec) => {
        if (sec.id !== sectionId) return sec;
        return {
          ...sec,
          blocks: sec.blocks.filter((b) => b.id !== blockId),
        };
      })
    );
  };

  const handleLoadTemplate = (template: string) => {
    if (template === 'executive') {
      setTitle('Executive Board Dossier');
      setSections([
        {
          id: 'sec-1',
          title: 'Audience & Engagement',
          blocks: [
            { id: 'b-1', type: 'metric', title: 'Followers', config: { metricLabel: 'Total Reach', metricValue: '842,100', metricChange: 12.8 } },
            { id: 'b-2', type: 'chart', title: 'Trajectory', config: { chartType: 'area' } },
          ],
        },
        {
          id: 'sec-2',
          title: 'Top Content Leadership',
          blocks: [{ id: 'b-3', type: 'table', title: 'Top Performing Posts', config: {} }],
        },
      ]);
    }
  };

  const handleSave = async () => {
    try {
      if (initialReport) {
        await updateMutation.mutateAsync({
          reportId: initialReport.id,
          data: { title, dateRange, sections },
        });
      } else {
        await createMutation.mutateAsync({
          title,
          dateRange,
          sections,
        });
      }
      router.push('/app/reports');
    } catch (err: any) {
      alert(err.message || 'Failed to save report');
    }
  };

  return (
    <div className="flex flex-col gap-6 lg:flex-row items-start">
      <ReportSidebar
        title={title}
        onTitleChange={setTitle}
        dateRange={dateRange}
        onDateRangeChange={setDateRange}
        onAddSection={handleAddSection}
        onLoadTemplate={handleLoadTemplate}
        onSave={handleSave}
        isSaving={createMutation.isPending || updateMutation.isPending}
      />

      <div className="flex-1 w-full rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <ReportCanvas
          sections={sections}
          onAddBlock={handleAddBlock}
          onRemoveBlock={handleRemoveBlock}
          isEditable={true}
        />
      </div>
    </div>
  );
}
