'use client';

import { useI18n } from '@/lib/i18n/provider';
import * as React from 'react';
import { useAuthStore } from '../../lib/auth/auth-store';
import { Dropdown, type DropdownItem, Avatar } from '@voxera/ui';

export function UserMenu() {
  const { t } = useI18n();
  const { user, logout } = useAuthStore();

  const dropdownItems: DropdownItem[] = [
    {
      id: 'user-info',
      label: (
        <div className="flex flex-col py-1">
          <span className="font-semibold text-slate-900 dark:text-white">
            {user?.firstName} {user?.lastName}
          </span>
          <span className="text-[11px] text-slate-500 dark:text-slate-400">{user?.email}</span>
        </div>
      ),
      disabled: true,
    },
    { id: 'div-1', label: '', divider: true },
    {
      id: 'profile',
      label: 'Profile & Account',
      onClick: () => {
        window.location.href = '/settings/profile';
      },
    },
    {
      id: 'sessions',
      label: 'Active Sessions',
      onClick: () => {
        window.location.href = '/settings/security';
      },
    },
    { id: 'div-2', label: '', divider: true },
    {
      id: 'logout',
      label: 'Sign Out',
      danger: true,
      onClick: async () => {
        await logout();
        window.location.href = '/login';
      },
    },
  ];

  return (
    <Dropdown
      align="right"
      trigger={
        <button
          type="button"
          className="flex items-center gap-2 rounded-full ring-2 ring-transparent transition hover:ring-slate-300 dark:hover:ring-slate-700"
          aria-label={t('user.openMenu')}
        >
          <Avatar
            src={user?.avatar}
            name={user ? `${user.firstName} ${user.lastName}` : 'User'}
            size="sm"
          />
        </button>
      }
      items={dropdownItems}
    />
  );
}
