'use client';

import { T } from '@/components/i18n/t';
import { useI18n } from '@/lib/i18n/provider';
import * as React from 'react';
import { Badge, Tabs, SearchInput } from '@voxera/ui';
import { DEFAULT_ORG_ROLES, DEFAULT_WORKSPACE_ROLES, RESOURCES } from '@voxera/constants';

export function RolePermissionMatrix() {
  const { t } = useI18n();
  const [activeTab, setActiveTab] = React.useState('org');
  const [search, setSearch] = React.useState('');

  const orgRoleList = Object.entries(DEFAULT_ORG_ROLES).map(([key, value]) => ({
    roleKey: key,
    name: value.name,
    permissions: value.permissions as readonly string[],
  }));

  const wsRoleList = Object.entries(DEFAULT_WORKSPACE_ROLES).map(([key, value]) => ({
    roleKey: key,
    name: value.name,
    permissions: value.permissions as readonly string[],
  }));

  const roles = activeTab === 'org' ? orgRoleList : wsRoleList;

  const filteredResources = RESOURCES.filter((res) =>
    !search.trim() || res.toLowerCase().includes(search.toLowerCase())
  );

  const hasPermission = (permissions: readonly string[], resource: string) => {
    if (permissions.includes('*:*')) return true;
    if (permissions.includes(`${resource}:*`)) return true;
    return permissions.some((p) => p.startsWith(`${resource}:`));
  };

  const getPermissionDetails = (permissions: readonly string[], resource: string) => {
    if (permissions.includes('*:*')) return 'Full Access (*:*)';
    if (permissions.includes(`${resource}:*`)) return 'All Actions (*)';
    const specific = permissions.filter((p) => p.startsWith(`${resource}:`));
    if (specific.length === 0) return 'No Access';
    return specific.map((s) => s.split(':')[1]).join(', ');
  };

  const tabs = [
    { id: 'org', label: 'Organization Roles' },
    { id: 'ws', label: 'Workspace Roles' },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <Tabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} variant="pills" />
        <SearchInput
          placeholder={t('ui.rolePermissionMatrix.filterResources')}
          value={search}
          onChange={(val) => setSearch(val)}
          onClear={() => setSearch('')}
          className="max-w-xs"
        />
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-600 dark:text-slate-300">
            <thead className="border-b border-slate-100 bg-slate-50/80 font-bold uppercase tracking-wider text-slate-400 dark:border-slate-800 dark:bg-slate-950/40">
              <tr>
                <th className="px-4 py-3 min-w-[180px]"><T k="ui.rolePermissionMatrix.resourceDomain" /></th>
                {roles.map((r) => (
                  <th key={r.roleKey} className="px-4 py-3">
                    {r.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredResources.map((resource) => (
                <tr
                  key={resource}
                  className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40"
                >
                  <td className="px-4 py-3 font-semibold capitalize text-slate-900 dark:text-white">
                    {resource.replace(/_/g, ' ')}
                  </td>

                  {roles.map((r) => {
                    const permitted = hasPermission(r.permissions, resource);
                    const details = getPermissionDetails(r.permissions, resource);

                    return (
                      <td key={r.roleKey} className="px-4 py-3">
                        <div className="flex flex-col gap-1">
                          <Badge
                            variant={permitted ? 'success' : 'outline'}
                            size="sm"
                            className="w-fit"
                          >
                            {permitted ? '✓ Allowed' : '— Restricted'}
                          </Badge>
                          <span className="text-[10px] text-slate-400 font-mono">
                            {details}
                          </span>
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
