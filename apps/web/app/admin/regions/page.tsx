'use client';

import React from 'react';
import { Badge, Button } from '@voxera/ui';

export default function AdminRegionsPage() {
  const regions = [
    { id: 'us-east', name: 'US East (N. Virginia)', status: 'healthy', tenants: 142, latencyMs: 24, failoverTarget: 'us-west' },
    { id: 'us-west', name: 'US West (Oregon)', status: 'healthy', tenants: 88, latencyMs: 38, failoverTarget: 'us-east' },
    { id: 'eu-west', name: 'EU West (Frankfurt)', status: 'healthy', tenants: 64, latencyMs: 72, failoverTarget: 'eu-west-2' },
    { id: 'ap-south', name: 'AP South (Mumbai)', status: 'healthy', tenants: 31, latencyMs: 110, failoverTarget: 'ap-southeast-1' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">Multi-Region & Data Residency Infrastructure</h1>
          <p className="text-xs text-slate-500 mt-1">
            Global service registry, regional routing health, and cross-region failover configuration.
          </p>
        </div>
        <Badge variant="success">All 4 Regions Operational</Badge>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {regions.map((r) => (
          <div
            key={r.id}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
          >
            <div className="flex justify-between items-center">
              <div>
                <h3 className="font-semibold text-slate-900 dark:text-white text-base">{r.name}</h3>
                <div className="text-xs font-mono text-slate-400 mt-0.5">{r.id}.voxera.internal</div>
              </div>
              <Badge variant="success">HEALTHY</Badge>
            </div>

            <div className="grid grid-cols-3 gap-2 bg-slate-50 dark:bg-slate-950 p-3 rounded-lg text-xs">
              <div>
                <div className="text-slate-400">Tenants</div>
                <div className="font-bold text-slate-900 dark:text-white text-sm mt-0.5">{r.tenants}</div>
              </div>
              <div>
                <div className="text-slate-400">API Latency</div>
                <div className="font-bold text-indigo-600 dark:text-indigo-400 text-sm mt-0.5">{r.latencyMs} ms</div>
              </div>
              <div>
                <div className="text-slate-400">Failover</div>
                <div className="font-mono text-slate-700 dark:text-slate-300 text-[11px] mt-0.5">{r.failoverTarget}</div>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <Button size="sm" variant="outline">Test Regional Endpoint</Button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
