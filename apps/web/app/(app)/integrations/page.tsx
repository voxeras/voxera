'use client';

import * as React from 'react';
import { useIntegrations, useToggleIntegration } from '../../../lib/query/hooks/use-integrations';
import { Badge, Switch, Spinner, EmptyState } from '@voxera/ui';

export default function IntegrationsPage() {
  const { data: integrations = [], isLoading } = useIntegrations();
  const toggleMutation = useToggleIntegration();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
          Integrations Hub
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-slate-500 dark:text-slate-400">
          Connect your marketing stack, CRM tools, cloud asset stores, and team communication apps.
        </p>
      </div>

      {isLoading ? (
        <div className="flex h-64 items-center justify-center rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <Spinner size="lg" color="primary" />
        </div>
      ) : integrations.length === 0 ? (
        <EmptyState
          title="No Integrations Available"
          description="Third-party ecosystem connectors are currently unavailable."
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {integrations.map((item) => (
            <div
              key={item.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 space-y-4"
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <Badge variant="outline" size="sm" className="capitalize text-[10px]">
                    {item.category}
                  </Badge>
                  <Switch
                    checked={item.connected}
                    onChange={(checked) =>
                      toggleMutation.mutate({ id: item.id, enabled: checked })
                    }
                  />
                </div>

                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    {item.name}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-3">
                    {item.description}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-[11px] text-slate-400 dark:border-slate-800">
                <span>Status</span>
                <span className={item.connected ? 'text-emerald-600 font-bold' : 'text-slate-400'}>
                  {item.connected ? '● Connected' : '○ Disabled'}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
