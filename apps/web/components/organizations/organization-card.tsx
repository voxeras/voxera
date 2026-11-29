'use client';

import { T } from '@/components/i18n/t';
import * as React from 'react';
import Link from 'next/link';
import { Avatar, Badge, Button } from '@voxera/ui';
import type { Organization } from '@voxera/types';

export interface OrganizationCardProps {
  organization: Organization;
  isActive?: boolean;
  onSelect?: () => void;
}

export function OrganizationCard({
  organization,
  isActive = false,
  onSelect,
}: OrganizationCardProps) {
  const memberCount = organization.usageCounters?.members ?? 1;
  const workspaceCount = organization.usageCounters?.workspaces ?? 1;

  return (
    <div
      className={`flex flex-col justify-between rounded-2xl border bg-white p-5 shadow-xs transition hover:shadow-md dark:bg-slate-900 ${
        isActive
          ? 'border-primary-500 ring-2 ring-primary-500/20 dark:border-primary-500'
          : 'border-slate-200 hover:border-slate-300 dark:border-slate-800'
      }`}
    >
      <div className="space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3 min-w-0">
            <Avatar
              name={organization.name}
              src={organization.logo || undefined}
              size="md"
            />
            <div className="flex flex-col min-w-0">
              <h3 className="truncate text-sm font-bold text-slate-900 dark:text-white">
                {organization.name}
              </h3>
              <span className="truncate text-xs text-slate-400">
                slug: {organization.slug}
              </span>
            </div>
          </div>

          {isActive && (
            <Badge variant="primary" size="sm">
              <T k="ui.organizationsOrganizationCard.activeOrg" />
            </Badge>
          )}
        </div>

        {/* Counters */}
        <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-2.5 text-center text-xs dark:bg-slate-950/40">
          <div>
            <span className="block font-bold text-slate-900 dark:text-white">
              {workspaceCount}
            </span>
            <span className="text-[11px] text-slate-400"><T k="cmd.workspaces" /></span>
          </div>
          <div>
            <span className="block font-bold text-slate-900 dark:text-white">
              {memberCount}
            </span>
            <span className="text-[11px] text-slate-400"><T k="ui.organizationsOrganizationCard.members" /></span>
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="mt-5 flex items-center gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
        {!isActive && onSelect && (
          <Button variant="default" size="sm" onClick={onSelect} className="flex-1 text-xs">
            <T k="ui.organizationsOrganizationCard.switchToOrg" />
          </Button>
        )}
        <Link
          href={`/organizations/${organization._id}`}
          className={!isActive && onSelect ? 'flex-1' : 'w-full'}
        >
          <Button variant="outline" size="sm" className="w-full text-xs">
            <T k="ui.organizationsOrganizationCard.manageOrg" />
          </Button>
        </Link>
      </div>
    </div>
  );
}
