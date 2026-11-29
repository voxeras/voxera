'use client';

import { T } from '@/components/i18n/t';
import * as React from 'react';
import Link from 'next/link';
import { Badge, Button } from '@voxera/ui';
import type { Workspace } from '@voxera/types';

export interface WorkspaceCardProps {
  workspace: Workspace & { workspaceRole?: string };
  isActive?: boolean;
  onSelect?: () => void;
}

export function WorkspaceCard({
  workspace,
  isActive = false,
  onSelect,
}: WorkspaceCardProps) {
  const role = workspace.workspaceRole || 'manager';
  const color = workspace.color || '#6366f1';

  return (
    <div
      className={`flex flex-col justify-between rounded-2xl border bg-white p-5 shadow-xs transition hover:-translate-y-0.5 hover:shadow-card dark:bg-slate-900 ${
        isActive
          ? 'border-primary-500 ring-2 ring-primary-500/20 dark:border-primary-500'
          : 'border-slate-200 hover:border-slate-300 dark:border-slate-800'
      }`}
    >
      <div className="space-y-3">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className="h-4 w-4 shrink-0 rounded-full shadow-xs"
              style={{ backgroundColor: color }}
            />
            <h3 className="truncate text-sm font-semibold text-slate-900 dark:text-white">
              {workspace.name}
            </h3>
          </div>

          <Badge variant="outline" size="sm" className="capitalize">
            {role}
          </Badge>
        </div>

        <p className="line-clamp-2 text-xs text-slate-500 dark:text-slate-400">
          {workspace.description || 'No workspace description configured.'}
        </p>

        <div className="flex items-center justify-between text-[11px] text-slate-400 border-t border-slate-100 pt-2.5 dark:border-slate-800">
          <span><T k="ui.workspacesWorkspaceCard.tz" />{' '}{workspace.settings?.timezone || 'UTC'}</span>
          <span>slug: {workspace.slug}</span>
        </div>
      </div>

      {/* Actions */}
      <div className="mt-4 flex items-center gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
        {!isActive && onSelect && (
          <Button variant="default" size="sm" onClick={onSelect} className="flex-1 text-xs">
            <T k="ui.feedbackForbiddenPage.switchWorkspace" />
          </Button>
        )}
        <Link
          href={`/workspaces/${workspace._id || workspace.workspaceId}`}
          className={!isActive && onSelect ? 'flex-1' : 'w-full'}
        >
          <Button variant="outline" size="sm" className="w-full text-xs">
            <T k="ui.workspacesWorkspaceCard.manage" />
          </Button>
        </Link>
      </div>
    </div>
  );
}
