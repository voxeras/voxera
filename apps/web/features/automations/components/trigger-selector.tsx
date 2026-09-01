'use client';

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
  const options = [
    { value: 'new_comment', label: '💬 New Social Comment Received' },
    { value: 'new_message', label: '✉️ New Direct Message (DM) Received' },
    { value: 'mention_detected', label: '📣 Brand Mention Detected (Listening)' },
    { value: 'publication_completed', label: '🚀 Post Published Successfully' },
    { value: 'publication_failed', label: '⚠️ Publication Failed' },
    { value: 'approval_completed', label: '✅ Content Approval Granted' },
    { value: 'approval_rejected', label: '🛑 Content Changes Requested' },
  ];

  return (
    <Select
      label="When this event occurs:"
      value={value}
      onChange={(e: any) => onChange(e.target.value as TriggerType)}
      options={options}
    />
  );
}
