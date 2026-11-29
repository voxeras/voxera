import { T } from '@/components/i18n/t';
import * as React from 'react';
import { useTenantStore } from '../../lib/tenant/tenant-store';
import { Dropdown, type DropdownItem } from '@voxera/ui';

export interface WorkspaceSwitcherProps {
  onCreateWorkspace?: () => void;
}

export function WorkspaceSwitcher({ onCreateWorkspace }: WorkspaceSwitcherProps) {
  const { activeWorkspace, availableWorkspaces, setActiveWorkspace, activeOrganization } = useTenantStore();

  const dropdownItems: DropdownItem[] = React.useMemo(() => {
    if (!activeOrganization) {
      return [{ id: 'none', label: 'Select an organization first', disabled: true }];
    }

    const items: DropdownItem[] = availableWorkspaces.map((ws) => ({
      id: ws._id,
      label: (
        <div className="flex items-center justify-between w-full">
          <div className="flex items-center gap-2">
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: ws.color || '#6366F1' }}
            />
            <span className={activeWorkspace?._id === ws._id ? 'font-bold text-primary-600 dark:text-primary-400' : ''}>
              {ws.name}
            </span>
          </div>
          {activeWorkspace?._id === ws._id && (
            <span className="text-[10px] uppercase font-bold text-primary-600 dark:text-primary-400">
              <T k="ui.layoutOrganizationSwitcher.active" />
            </span>
          )}
        </div>
      ),
      onClick: () => setActiveWorkspace(ws),
    }));

    if (onCreateWorkspace) {
      items.push({ id: 'div-create', label: '', divider: true });
      items.push({
        id: 'create-ws',
        label: '+ Create New Workspace',
        onClick: onCreateWorkspace,
      });
    }

    return items;
  }, [availableWorkspaces, activeWorkspace, setActiveWorkspace, activeOrganization, onCreateWorkspace]);

  return (
    <Dropdown
      trigger={
        <button
          type="button"
          disabled={!activeOrganization}
          className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50/80 px-2.5 py-1.5 text-xs font-semibold text-slate-800 transition hover:bg-slate-100 disabled:opacity-50 dark:border-slate-800 dark:bg-slate-900/80 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          {activeWorkspace?.color && (
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: activeWorkspace.color }}
            />
          )}
          <span className="max-w-[120px] truncate">
            {activeWorkspace?.name || (activeOrganization ? 'Select Workspace' : 'No Org')}
          </span>
          <svg className="h-3.5 w-3.5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </button>
      }
      items={dropdownItems}
    />
  );
}
