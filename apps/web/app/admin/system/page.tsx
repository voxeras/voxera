'use client';

import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { adminApi, type AdminSystemInfo } from '../../../lib/api/admin';
import { Badge, Button } from '@voxera/ui';

export default function AdminSystemPage() {
  const { data: sys, isLoading, refetch } = useQuery<AdminSystemInfo>({
    queryKey: ['admin', 'system'],
    queryFn: () => adminApi.getSystemInfo(),
    refetchInterval: 10000,
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">System Runtime & Environment</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Node.js process metrics, memory allocations, CPU runtime, and connection pool status.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => refetch()} isLoading={isLoading}>
          Refresh
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Runtime Process Card */}
        <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
          <h3 className="font-bold text-slate-900 dark:text-white text-base">Node.js Process Information</h3>
          <div className="space-y-3 text-sm">
            <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
              <span className="text-slate-500">Service</span>
              <span className="font-mono font-semibold text-slate-900 dark:text-white">{sys?.service || '—'}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
              <span className="text-slate-500">Node Version</span>
              <span className="font-mono font-semibold text-slate-900 dark:text-white">{sys?.nodeVersion || '—'}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
              <span className="text-slate-500">Platform / Arch</span>
              <span className="font-mono font-semibold text-slate-900 dark:text-white">{sys?.platform || '—'} / {sys?.arch || '—'}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
              <span className="text-slate-500">Process PID</span>
              <span className="font-mono font-semibold text-slate-900 dark:text-white">{sys?.pid ?? '—'}</span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-slate-500">Environment</span>
              <Badge variant="primary" size="sm">{sys?.environment || '—'}</Badge>
            </div>
          </div>
        </div>

        {/* Memory Allocation Card */}
        <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
          <h3 className="font-bold text-slate-900 dark:text-white text-base">Memory & CPU Usage</h3>
          <div className="space-y-3 text-sm">
            <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
              <span className="text-slate-500">Heap Used</span>
              <span className="font-mono font-semibold text-indigo-600 dark:text-indigo-400">{sys?.memory?.heapUsedMb != null ? `${sys.memory.heapUsedMb} MB` : '—'}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
              <span className="text-slate-500">Heap Total</span>
              <span className="font-mono font-semibold text-slate-900 dark:text-white">{sys?.memory?.heapTotalMb != null ? `${sys.memory.heapTotalMb} MB` : '—'}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
              <span className="text-slate-500">Resident Set Size (RSS)</span>
              <span className="font-mono font-semibold text-slate-900 dark:text-white">{sys?.memory?.rssMb != null ? `${sys.memory.rssMb} MB` : '—'}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
              <span className="text-slate-500">CPU User Time</span>
              <span className="font-mono font-semibold text-slate-900 dark:text-white">{sys?.cpu?.userTimeMs != null ? `${sys.cpu.userTimeMs} ms` : '—'}</span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-slate-500">CPU System Time</span>
              <span className="font-mono font-semibold text-slate-900 dark:text-white">{sys?.cpu?.systemTimeMs != null ? `${sys.cpu.systemTimeMs} ms` : '—'}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
