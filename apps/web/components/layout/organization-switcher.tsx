import { T } from '@/components/i18n/t';
import * as React from 'react';
import { useTenantStore } from '../../lib/tenant/tenant-store';
import { Dropdown, type DropdownItem, Avatar } from '@voxera/ui';

export interface OrganizationSwitcherProps {
  onCreateOrganization?: () => void;
}

export function OrganizationSwitcher({ onCreateOrganization }: OrganizationSwitcherProps) {
  const { activeOrganization, availableOrganizations, setActiveOrganization } = useTenantStore();

  const dropdownItems: DropdownItem[] = React.useMemo(() => {
    const items: DropdownItem[] = availableOrganizations.map((org) => ({
      id: org._id,
      label: (
        <div className="flex items-center justify-between w-full">
          <span className={activeOrganization?._id === org._id ? 'font-bold text-primary-600 dark:text-primary-400' : ''}>
            {org.name}
          </span>
          {activeOrganization?._id === org._id && (
            <span className="text-[10px] uppercase font-bold text-primary-600 dark:text-primary-400">
              <T k="ui.layoutOrganizationSwitcher.active" />
            </span>
          )}
        </div>
      ),
      onClick: () => setActiveOrganization(org),
    }));

    if (onCreateOrganization) {
      items.push({ id: 'div-create', label: '', divider: true });
      items.push({
        id: 'create-org',
        label: '+ Create New Organization',
        onClick: onCreateOrganization,
      });
    }

    return items;
  }, [availableOrganizations, activeOrganization, setActiveOrganization, onCreateOrganization]);

  return (
    <Dropdown
      trigger={
        <button
          type="button"
          className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50/80 px-2.5 py-1.5 text-xs font-semibold text-slate-800 transition hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900/80 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <Avatar
            name={activeOrganization?.name || 'Org'}
            size="xs"
            shape="square"
          />
          <span className="max-w-[120px] truncate">
            {activeOrganization?.name || 'Select Organization'}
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
