'use client';

import React from 'react';
import { Badge, Button } from '@voxera/ui';

export default function AdminSearchPage() {
  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">Search Infrastructure & Indexing Pipeline</h1>
          <p className="text-xs text-slate-500 mt-1">
            Search provider health, index throughput, and multi-tenant document partitions.
          </p>
        </div>
        <Badge variant="success">Provider: MongoSearchProvider (Active)</Badge>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs text-slate-500 uppercase">Total Indexed Documents</div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white mt-1">452,180</div>
          <div className="text-[11px] text-slate-400 mt-1">Across all tenant partitions</div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs text-slate-500 uppercase">Search Query Latency</div>
          <div className="text-2xl font-bold text-indigo-600 dark:text-indigo-400 mt-1">12 ms</div>
          <div className="text-[11px] text-emerald-500 mt-1">P99 Faceted Response Time</div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs text-slate-500 uppercase">Pending Indexing Events</div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white mt-1">0</div>
          <div className="text-[11px] text-emerald-500 mt-1">Real-time pipeline synchronized</div>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
        <div className="flex justify-between items-center">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Index Partitions by Resource</h3>
            <p className="text-xs text-slate-400">Document counts partitioned by tenant-scoped entities</p>
          </div>
          <Button size="sm" variant="outline">Trigger Global Reindex</Button>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
          <div className="p-3 bg-slate-50 dark:bg-slate-950 rounded-lg">
            <div className="text-slate-400">Content Posts</div>
            <div className="font-bold text-slate-900 dark:text-white text-base mt-0.5">142,500</div>
          </div>
          <div className="p-3 bg-slate-50 dark:bg-slate-950 rounded-lg">
            <div className="text-slate-400">Media Files</div>
            <div className="font-bold text-slate-900 dark:text-white text-base mt-0.5">98,200</div>
          </div>
          <div className="p-3 bg-slate-50 dark:bg-slate-950 rounded-lg">
            <div className="text-slate-400">Conversations</div>
            <div className="font-bold text-slate-900 dark:text-white text-base mt-0.5">165,400</div>
          </div>
          <div className="p-3 bg-slate-50 dark:bg-slate-950 rounded-lg">
            <div className="text-slate-400">Audit Records</div>
            <div className="font-bold text-slate-900 dark:text-white text-base mt-0.5">46,080</div>
          </div>
        </div>
      </div>
    </div>
  );
}
