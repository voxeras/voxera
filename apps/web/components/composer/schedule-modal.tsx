'use client';

import { T } from '@/components/i18n/t';
import { useI18n } from '@/lib/i18n/provider';
import * as React from 'react';
import { Dialog, Input, Select, Button } from '@voxera/ui';
import { apiClient } from '../../lib/api/client';

export interface ScheduleModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (date: string, time: string, timezone: string) => void;
  defaultTimezone?: string;
  isLoading?: boolean;
  accountId?: string;
}

const COMMON_TIMEZONES = [
  { value: 'UTC', label: 'UTC (Coordinated Universal Time)' },
  { value: 'America/New_York', label: 'America/New_York (Eastern)' },
  { value: 'America/Chicago', label: 'America/Chicago (Central)' },
  { value: 'America/Denver', label: 'America/Denver (Mountain)' },
  { value: 'America/Los_Angeles', label: 'America/Los_Angeles (Pacific)' },
  { value: 'Europe/London', label: 'Europe/London (GMT/BST)' },
  { value: 'Europe/Paris', label: 'Europe/Paris (CET)' },
  { value: 'Asia/Dubai', label: 'Asia/Dubai (GST)' },
  { value: 'Asia/Kolkata', label: 'Asia/Kolkata (IST)' },
  { value: 'Asia/Singapore', label: 'Asia/Singapore (SGT)' },
  { value: 'Asia/Tokyo', label: 'Asia/Tokyo (JST)' },
  { value: 'Australia/Sydney', label: 'Australia/Sydney (AEST)' },
];

export function ScheduleModal({
  isOpen,
  onClose,
  onConfirm,
  defaultTimezone = 'UTC',
  isLoading = false,
  accountId,
}: ScheduleModalProps) {
  const { t: i18nT } = useI18n();
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const defaultDateStr = tomorrow.toISOString().split('T')[0];

  const [date, setDate] = React.useState(defaultDateStr);
  const [time, setTime] = React.useState('10:00');
  const [suggestion, setSuggestion] = React.useState<string | null>(null);
  const [timezone, setTimezone] = React.useState(() => {
    try {
      const userTz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (COMMON_TIMEZONES.some((t) => t.value === userTz)) {
        return userTz;
      }
    } catch {
      // fallback
    }
    return defaultTimezone;
  });

  React.useEffect(() => {
    if (!isOpen || !accountId) return;
    let cancelled = false;
    apiClient
      .get<{ hour: number; reason: string }>('/api/v1/analytics/suggested-hour', {
        params: { socialProviderAccountId: accountId },
      })
      .then((data) => {
        if (cancelled || typeof data.hour !== 'number') return;
        setTime(`${String(data.hour).padStart(2, '0')}:00`);
        setSuggestion(data.reason);
      })
      .catch(() => {
        if (!cancelled) setSuggestion(null);
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, accountId]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!date || !time) return;
    onConfirm(date, time, timezone);
  };

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      title={i18nT('ui.composerScheduleModal.scheduleForLater')}
      description="Choose when this post should go out. We'll queue it for each selected account."
      size="md"
    >
      <form onSubmit={handleSubmit} className="space-y-4 pt-2">
        <div className="grid grid-cols-2 gap-3">
          <Input
            label={i18nT('ui.composerScheduleModal.publishDate')}
            type="date"
            required
            value={date}
            min={new Date().toISOString().split('T')[0]}
            onChange={(e) => setDate(e.target.value)}
          />
          <Input
            label={i18nT('ui.composerScheduleModal.publishTime')}
            type="time"
            required
            value={time}
            onChange={(e) => setTime(e.target.value)}
          />
        </div>

        <Select
          label={i18nT('ui.settingsProfile.timezone')}
          value={timezone}
          onChange={(e) => setTimezone(e.target.value)}
          options={COMMON_TIMEZONES}
        />

        {suggestion ? (
          <p className="rounded-lg bg-indigo-50 p-3 text-xs text-indigo-800 dark:bg-indigo-950/40 dark:text-indigo-200">
            {suggestion}
          </p>
        ) : null}

        <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
          <span className="font-medium text-slate-700 dark:text-slate-300"><T k="ui.composerScheduleModal.scheduledDispatch" />{' '}</span>
          {date} at {time} ({timezone})
        </div>

        <div className="flex justify-end gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
          <Button variant="outline" size="sm" type="button" onClick={onClose}>
            <T k="feedback.cancel" />
          </Button>
          <Button variant="default" size="sm" type="submit" isLoading={isLoading}>
            <T k="ui.composerScheduleModal.confirmSchedule" />
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
