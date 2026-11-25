'use client';

import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { adminApi } from '../../../lib/api/admin';
import { Badge, Button } from '@voxera/ui';
import Link from 'next/link';

export default function AdminQueuesPage() {
  const { data: queues, isLoading, refetch } = useQuery({
    queryKey: ['admin', 'queues'],
    queryFn: () => adminApi.getQueues(),
    refetchInterval: 5000,
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">BullMQ Queues & Workers</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Real-time backlog, active workers, completed throughput, and dead-letter detection.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" onClick={() => refetch()} isLoading={isLoading}>
            Refresh
          </Button>
          <Link href="/admin/dlq">
            <Button variant="danger" size="sm">Inspect DLQ</Button>
          </Link>
        </div>
      </div>

      {/* Queues Table */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 text-xs uppercase font-semibold border-b border-slate-200 dark:border-slate-800">
            <tr>
              <th className="px-6 py-4">Queue Name</th>
              <th className="px-6 py-4">Waiting</th>
              <th className="px-6 py-4">Active</th>
              <th className="px-6 py-4">Completed</th>
              <th className="px-6 py-4">Failed</th>
              <th className="px-6 py-4">Delayed</th>
              <th className="px-6 py-4">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300 font-medium">
            {(queues ?? []).length === 0 ? (
              <tr>
                <td colSpan={7} className="px-6 py-8 text-sm text-slate-500">
                  No queue telemetry was returned.
                </td>
              </tr>
            ) : null}
            {(queues ?? []).map((q) => (
              <tr key={q.name} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30">
                <td className="px-6 py-4 font-bold text-slate-900 dark:text-white font-mono text-xs">{q.name}</td>
                <td className="px-6 py-4">{q.waiting}</td>
                <td className="px-6 py-4 font-semibold text-indigo-600 dark:text-indigo-400">{q.active}</td>
                <td className="px-6 py-4 text-emerald-600 dark:text-emerald-400">{q.completed.toLocaleString()}</td>
                <td className="px-6 py-4">
                  {q.failed > 0 ? (
                    <span className="text-rose-600 dark:text-rose-400 font-bold">{q.failed}</span>
                  ) : (
                    '0'
                  )}
                </td>
                <td className="px-6 py-4 text-slate-400">{q.delayed}</td>
                <td className="px-6 py-4">
                  {q.failed > 0 ? (
                    <Badge variant="error" size="sm">Failed Jobs</Badge>
                  ) : (
                    <Badge variant="success" size="sm">Healthy</Badge>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
