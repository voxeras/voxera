'use client';

import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { adminApi, type AdminHealthReport } from '../../../lib/api/admin';
import { Badge, Button } from '@voxera/ui';

export default function AdminHealthPage() {
  const { data: health, isLoading, refetch } = useQuery<AdminHealthReport>({
    queryKey: ['admin', 'health'],
    queryFn: () => adminApi.getHealth(),
    refetchInterval: 10000,
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">Dependency & Infrastructure Health</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Deep readiness probes with round-trip latency measurements for databases and queues.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => refetch()} isLoading={isLoading}>
          Re-check Now
        </Button>
      </div>

      {/* Overall Status Banner */}
      <div className={`p-6 rounded-2xl border flex items-center justify-between ${
        health?.status === 'healthy'
          ? 'bg-emerald-50/60 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800/40'
          : health?.status === 'degraded'
          ? 'bg-amber-50/60 dark:bg-amber-950/20 border-amber-200 dark:border-amber-800/40'
          : 'bg-rose-50/60 dark:bg-rose-950/20 border-rose-200 dark:border-rose-800/40'
      }`}>
        <div className="flex items-center gap-4">
          <div className={`h-12 w-12 rounded-2xl flex items-center justify-center ${
            health?.status === 'healthy' ? 'bg-emerald-500 text-white' : 'bg-rose-500 text-white'
          }`}>
            <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <div>
            <h3 className="text-lg font-semibold tracking-tight text-slate-900 dark:text-white capitalize">
              System State: {health?.status ?? 'Unknown'}
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
              Service: <span className="font-mono">{health?.service || '—'}</span> • Version: <span className="font-mono">{health?.version || '—'}</span>
            </p>
          </div>
        </div>
        <Badge variant={health?.status === 'healthy' ? 'success' : 'error'} size="md">
          {health?.status?.toUpperCase() ?? 'UNKNOWN'}
        </Badge>
      </div>

      {/* Dependencies Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {Object.entries(health?.dependencies ?? {}).length === 0 ? (
          <div className="md:col-span-3 p-6 text-sm text-slate-500 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            No dependency probes were returned.
          </div>
        ) : null}
        {Object.entries(health?.dependencies ?? {}).map(([name, dep]) => (
          <div key={name} className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-900 dark:text-white uppercase tracking-wider text-xs">{name}</span>
              <Badge variant={dep.status === 'healthy' ? 'success' : dep.status === 'degraded' ? 'warning' : 'error'} size="sm">
                {dep.status}
              </Badge>
            </div>
            <div>
              <div className="flex items-baseline gap-2">
                <span className="text-2xl font-bold text-slate-900 dark:text-white">{dep.latencyMs}</span>
                <span className="text-xs text-slate-500">ms ping</span>
              </div>
              {dep.message && (
                <p className="mt-2 text-xs text-rose-600 dark:text-rose-400">{dep.message}</p>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
