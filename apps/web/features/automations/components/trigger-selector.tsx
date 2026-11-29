'use client';

import { useI18n } from '@/lib/i18n/provider';
import * as React from 'react';
import { Select } from '@voxera/ui';
import type { TriggerType } from '../types/automation.types';

export function TriggerSelector({
  value,
  onChange,
}: {
  value: TriggerType;
  onChange: (val: TriggerType) => void;
}) {
  const { t } = useI18n();
  const options = [
    { value: 'inbox.message_received', label: 'Inbox message received' },
    { value: 'listening.alert_triggered', label: 'Listening alert' },
    { value: 'publication.completed', label: 'Post published' },
    { value: 'publication.failed', label: 'Post failed' },
    { value: 'social.account_expired', label: 'Posting account expired' },
    { value: 'approval.approved', label: 'Content approval granted' },
    { value: 'approval.rejected', label: 'Content changes requested' },
  ];

  return (
    <Select
      label={t('ui.componentsTriggerSelector.whenThisEventOccurs')}
      value={value}
      onChange={(e: any) => onChange(e.target.value as TriggerType)}
      options={options}
    />
  );
}
