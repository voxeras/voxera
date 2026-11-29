'use client';

import { useI18n } from '@/lib/i18n/provider';
import * as React from 'react';
import { Select, SearchInput } from '@voxera/ui';

export interface InboxFilterBarProps {
  status: string;
  onStatusChange: (status: string) => void;
  provider: string;
  onProviderChange: (provider: string) => void;
  priority: string;
  onPriorityChange: (priority: string) => void;
  search: string;
  onSearchChange: (search: string) => void;
}

export function InboxFilterBar({
  status,
  onStatusChange,
  provider,
  onProviderChange,
  priority,
  onPriorityChange,
  search,
  onSearchChange,
}: InboxFilterBarProps) {
  const { t } = useI18n();
  return (
    <div className="flex flex-wrap items-center gap-2.5 border-b border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
      <SearchInput
        placeholder={t('ui.inboxFilterBar.filterConversations')}
        value={search}
        onChange={onSearchChange}
        onClear={() => onSearchChange('')}
        className="w-full sm:w-48"
      />

      <Select
        value={status}
        onChange={(e: any) => onStatusChange(e.target.value)}
        options={[
          { value: 'all', label: 'All Statuses' },
          { value: 'open', label: 'Open' },
          { value: 'pending', label: 'Pending' },
          { value: 'resolved', label: 'Resolved' },
          { value: 'closed', label: 'Closed' },
        ]}
        className="w-32"
      />

      <Select
        value={provider}
        onChange={(e: any) => onProviderChange(e.target.value)}
        options={[
          { value: 'all', label: 'All Channels' },
          { value: 'instagram', label: 'Instagram' },
          { value: 'facebook', label: 'Facebook' },
          { value: 'twitter', label: 'X (Twitter)' },
          { value: 'linkedin', label: 'LinkedIn' },
        ]}
        className="w-32"
      />

      <Select
        value={priority}
        onChange={(e: any) => onPriorityChange(e.target.value)}
        options={[
          { value: 'all', label: 'All Priorities' },
          { value: 'urgent', label: 'Urgent Only' },
          { value: 'high', label: 'High Priority' },
        ]}
        className="w-32"
      />
    </div>
  );
}
