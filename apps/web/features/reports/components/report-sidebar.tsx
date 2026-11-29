'use client';

import { T } from '@/components/i18n/t';
import { useI18n } from '@/lib/i18n/provider';
import * as React from 'react';
import { Button, Input, Select } from '@voxera/ui';

export interface ReportSidebarProps {
  title: string;
  onTitleChange: (title: string) => void;
  dateRange: string;
  onDateRangeChange: (range: string) => void;
  campaignId?: string;
  campaigns?: Array<{ id: string; name: string }>;
  onCampaignChange?: (campaignId: string) => void;
  onAddSection: (title: string) => void;
  onLoadTemplate: (template: string) => void;
  onSave: () => void;
  isSaving?: boolean;
}

export function ReportSidebar({
  title,
  onTitleChange,
  dateRange,
  onDateRangeChange,
  campaignId = '',
  campaigns = [],
  onCampaignChange,
  onAddSection,
  onLoadTemplate,
  onSave,
  isSaving = false,
}: ReportSidebarProps) {
  const { t: i18nT } = useI18n();
  const [sectionTitle, setSectionTitle] = React.useState('');

  const handleAddSection = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sectionTitle.trim()) return;
    onAddSection(sectionTitle.trim());
    setSectionTitle('');
  };

  return (
    <div className="w-full lg:w-80 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-6">
      <div className="space-y-4">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
          <T k="ui.componentsReportSidebar.reportProperties" />
        </h3>

        <Input
          label={i18nT('ui.componentsReportSidebar.reportTitle')}
          value={title}
          onChange={(e) => onTitleChange(e.target.value)}
          placeholder={i18nT('ui.componentsReportSidebar.eGQ3PerformanceSummary')}
        />

        <Select
          label={i18nT('ui.componentsReportSidebar.reportingTimeframe')}
          value={dateRange}
          onChange={(e: any) => onDateRangeChange(e.target.value)}
          options={[
            { value: '7d', label: 'Last 7 Days' },
            { value: '14d', label: 'Last 14 Days' },
            { value: '30d', label: 'Last 30 Days' },
            { value: '90d', label: 'Last 90 Days' },
          ]}
        />

        <Select
          label={i18nT('ads.campaign')}
          value={campaignId}
          onChange={(e: any) => onCampaignChange?.(e.target.value)}
          options={[{ value: '', label: 'No campaign' }, ...campaigns.map((campaign) => ({ value: campaign.id, label: campaign.name }))]}
        />
      </div>

      {/* Pre-built Templates */}
      <div className="space-y-3 border-t border-slate-100 pt-4 dark:border-slate-800">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
          <T k="ui.componentsReportSidebar.loadPresetTemplate" />
        </h3>

        <div className="space-y-1.5">
          {[
            { id: 'executive', name: 'Executive Summary' },
            { id: 'monthly', name: 'Monthly Social Review' },
            { id: 'content', name: 'Content Leaderboard' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => onLoadTemplate(t.id)}
              className="w-full text-left rounded-xl bg-slate-50 p-2.5 text-xs font-semibold text-slate-700 hover:bg-primary-50 hover:text-primary-700 dark:bg-slate-950/40 dark:text-slate-300 dark:hover:bg-primary-950/40 transition"
            >
              {t.name}
            </button>
          ))}
        </div>
      </div>

      {/* Add New Section */}
      <form onSubmit={handleAddSection} className="space-y-3 border-t border-slate-100 pt-4 dark:border-slate-800">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
          <T k="ui.componentsReportSidebar.addNewSection" />
        </h3>

        <Input
          placeholder={i18nT('ui.componentsReportSidebar.sectionNameEGInstagram')}
          value={sectionTitle}
          onChange={(e) => setSectionTitle(e.target.value)}
        />

        <Button variant="outline" size="sm" type="submit" className="w-full text-xs">
          + Add Section Canvas
        </Button>
      </form>

      {/* Save Action */}
      <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
        <Button
          variant="default"
          size="sm"
          onClick={onSave}
          isLoading={isSaving}
          className="w-full font-bold shadow-xs"
        >
          <T k="ui.componentsReportSidebar.savePublishReport" />
        </Button>
      </div>
    </div>
  );
}
