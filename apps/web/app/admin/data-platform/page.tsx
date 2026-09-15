'use client';

import React from 'react';
import { Badge } from '@voxera/ui';

export default function AdminDataPlatformPage() {
  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">Enterprise Data Platform & Aggregation</h1>
          <p className="text-xs text-slate-500 mt-1">
            Normalized snapshot ingestion rates, incremental rollups, and storage capacity metrics.
          </p>
        </div>
        <Badge variant="primary">Data Warehouse Engine: Active</Badge>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs text-slate-500 uppercase">Snapshots Today</div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white mt-1">1,248,500</div>
          <div className="text-[11px] text-emerald-500 mt-1">+18.4% ingestion rate</div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs text-slate-500 uppercase">Aggregation Latency</div>
          <div className="text-2xl font-bold text-indigo-600 dark:text-indigo-400 mt-1">42 ms</div>
          <div className="text-[11px] text-slate-400 mt-1">P95 Incremental Rollup</div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs text-slate-500 uppercase">Total Analytics Storage</div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white mt-1">48.6 GB</div>
          <div className="text-[11px] text-slate-400 mt-1">Compressed BSON</div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs text-slate-500 uppercase">Active Custom Formulas</div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white mt-1">182</div>
          <div className="text-[11px] text-emerald-500 mt-1">AST Evaluator: Healthy</div>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Scheduled Aggregation Pipelines</h3>
        <table className="w-full text-left text-xs">
          <thead className="text-slate-400 border-b border-slate-100 dark:border-slate-800">
            <tr>
              <th className="py-2">Pipeline Name</th>
              <th className="py-2">Cadence</th>
              <th className="py-2">Last Run</th>
              <th className="py-2">Processed Snapshots</th>
              <th className="py-2">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            <tr>
              <td className="py-3 font-medium text-slate-900 dark:text-white">Daily Metric Rollup</td>
              <td>Every 1 hour</td>
              <td>5 mins ago</td>
              <td>142,000</td>
              <td><Badge variant="success">SUCCESS</Badge></td>
            </tr>
            <tr>
              <td className="py-3 font-medium text-slate-900 dark:text-white">Weekly Organization Aggregation</td>
              <td>Every 6 hours</td>
              <td>2 hours ago</td>
              <td>880,000</td>
              <td><Badge variant="success">SUCCESS</Badge></td>
            </tr>
            <tr>
              <td className="py-3 font-medium text-slate-900 dark:text-white">Anomaly Detection Scanner</td>
              <td>Every 15 mins</td>
              <td>1 min ago</td>
              <td>24,500</td>
              <td><Badge variant="success">SUCCESS</Badge></td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
