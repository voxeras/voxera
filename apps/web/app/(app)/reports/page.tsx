'use client';

import * as React from 'react';
import Link from 'next/link';
import { useReports } from '../../../features/reports/hooks/use-reports';
import { Button, Badge, Spinner, EmptyState } from '@voxera/ui';

export default function ReportsIndexPage() {
  const { data: reports = [], isLoading } = useReports();

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-black tracking-tight text-slate-900 dark:text-white sm:text-2xl">
            Reports & Business Intelligence
          </h1>
          <p className="text-xs text-slate-500">
            Build, customize, schedule, and export modular performance intelligence dossiers.
          </p>
        </div>

        <Link href="/app/reports/create">
          <Button variant="default" size="sm" className="font-semibold shadow-xs">
            + Create New Report
          </Button>
        </Link>
      </div>

      {isLoading ? (
        <div className="flex h-64 items-center justify-center rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <Spinner size="lg" color="primary" />
        </div>
      ) : reports.length === 0 ? (
        <EmptyState
          title="No Reports Generated"
          description="Create your first custom performance report or load a preset executive template."
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {reports.map((report) => (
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
                    {report.title}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 mt-1">
                    {report.description || 'Custom multi-block intelligence dossier.'}
                  </p>
                </div>

                <div className="flex items-center justify-between text-[11px] text-slate-400 border-t border-slate-100 pt-2 dark:border-slate-800">
                  <span>Range: {report.dateRange}</span>
                  <span>Updated: {new Date(report.updatedAt).toLocaleDateString()}</span>
                </div>
              </div>

              <div className="mt-4 flex items-center gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                <Link href={`/app/reports/${report.id}`} className="flex-1">
                  <Button variant="default" size="sm" className="w-full text-xs">
                    View Report
                  </Button>
                </Link>
                <Link href={`/app/reports/${report.id}/edit`}>
                  <Button variant="outline" size="sm" className="text-xs">
                    Edit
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
