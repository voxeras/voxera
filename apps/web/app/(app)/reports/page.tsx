'use client';

import { useI18n } from '@/lib/i18n/provider';
import { T } from '../../../components/i18n/t';

import * as React from 'react';
import Link from 'next/link';
import { useReports } from '../../../features/reports/hooks/use-reports';
import { Button, Badge, Spinner, EmptyState, Select } from '@voxera/ui';
import { campaignsApi, type CampaignRecord } from '../../../lib/api/campaigns';
import { EMPTY_LIST } from '@/lib/query/empty';
import { QueryErrorState } from '@/components/feedback/query-error-state';
import { fmt } from '../../../lib/i18n/format';

export default function ReportsIndexPage() {
  const { t } = useI18n();
  const { data: reports = EMPTY_LIST, isLoading, isError: loadFailed, error: loadError, refetch: retryLoad } = useReports();
  const [campaignId, setCampaignId] = React.useState('all');
  const [campaigns, setCampaigns] = React.useState<CampaignRecord[]>([]);
  const visible = campaignId === 'all' ? reports : reports.filter((report) => report.campaignId === campaignId);

  React.useEffect(() => {
    campaignsApi.list().then(setCampaigns).catch(() => setCampaigns([]));
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
            <T k="pages.reports" />
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-500 dark:text-slate-400">
            <T k="ui.reports.buildCustomizeScheduleAndExport" />
          </p>
        </div>

        <Select
          value={campaignId}
          onChange={(event: any) => setCampaignId(event.target.value)}
          options={[{ value: 'all', label: 'All campaigns' }, ...campaigns.map((campaign) => ({ value: campaign.id, label: campaign.name }))]}
          className="w-44"
        />
        <Link href="/reports/create">
          <Button variant="default" size="sm" className="font-semibold shadow-xs">
            + Create New Report
          </Button>
        </Link>
      </div>

      {loadFailed ? (
        <QueryErrorState error={loadError} what="your reports" onRetry={() => retryLoad()} />
      ) : isLoading ? (
        <div className="flex h-64 items-center justify-center rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <Spinner size="lg" color="primary" />
        </div>
      ) : visible.length === 0 ? (
        <EmptyState
          title={t('ui.reports.noReportsGenerated')}
          description="Create your first custom performance report or load a preset executive template."
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((report) => (
            <div
              key={report.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <Badge variant="outline" size="sm" className="capitalize text-[10px]">
                    {report.templateType || 'Custom'}
                  </Badge>
                  {report.schedule?.enabled && (
                    <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                      {report.schedule.frequency}
                    </span>
                  )}
                </div>

                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    <T k={report.title} />
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 mt-1">
                    {report.description || 'Custom multi-block intelligence dossier.'}
                  </p>
                </div>

                <div className="flex items-center justify-between text-[11px] text-slate-400 border-t border-slate-100 pt-2 dark:border-slate-800">
                  <span><T k="ui.reports.range" />{' '}{report.dateRange}</span>
                  <span><T k="ui.reports.updated" />{' '}{fmt.date(report.updatedAt)}</span>
                </div>
              </div>

              <div className="mt-4 flex items-center gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                <Link href={`/reports/${report.id}`} className="flex-1">
                  <Button variant="default" size="sm" className="w-full text-xs">
                    <T k="ui.reports.viewReport" />
                  </Button>
                </Link>
                <Link href={`/reports/${report.id}/edit`}>
                  <Button variant="outline" size="sm" className="text-xs">
                    <T k="common.edit" />
                  </Button>
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
