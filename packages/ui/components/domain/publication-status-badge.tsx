import * as React from 'react';
import { cn } from '../../utils/cn';
import { UiText } from '../ui-text';

export interface PublicationStatusBadgeProps {
  status:
    | 'draft'
    | 'valid'
    | 'ready'
    | 'scheduled'
    | 'queued'
    | 'publishing'
    | 'published'
    | 'partially_published'
    | 'retrying'
    | 'failed'
    | 'cancelled'
    | string;
  size?: 'sm' | 'md';
  className?: string;
}

const PUBLICATION_CONFIG: Record<
  string,
  { label: string; bg: string; text: string; dot: string; pulse?: boolean }
> = {
  draft: {
    label: 'Draft',
    bg: 'bg-slate-100 dark:bg-slate-800',
    text: 'text-slate-700 dark:text-slate-300',
    dot: 'bg-slate-400',
  },
  valid: {
    label: 'Validated',
    bg: 'bg-teal-50 dark:bg-teal-950/40',
    text: 'text-teal-700 dark:text-teal-300',
    dot: 'bg-teal-500',
  },
  ready: {
    label: 'Ready to Publish',
    bg: 'bg-indigo-50 dark:bg-indigo-950/40',
    text: 'text-indigo-700 dark:text-indigo-300',
    dot: 'bg-indigo-500',
  },
  scheduled: {
    label: 'Scheduled',
    bg: 'bg-sky-50 dark:bg-sky-950/40',
    text: 'text-sky-700 dark:text-sky-300',
    dot: 'bg-sky-500',
  },
  queued: {
    label: 'Queued',
    bg: 'bg-purple-50 dark:bg-purple-950/40',
    text: 'text-purple-700 dark:text-purple-300',
    dot: 'bg-purple-500',
  },
  publishing: {
    label: 'Publishing...',
    bg: 'bg-blue-50 dark:bg-blue-950/40',
    text: 'text-blue-700 dark:text-blue-300',
    dot: 'bg-blue-500',
    pulse: true,
  },
  published: {
    label: 'Published',
    bg: 'bg-emerald-50 dark:bg-emerald-950/40',
    text: 'text-emerald-700 dark:text-emerald-300',
    dot: 'bg-emerald-500',
  },
  partially_published: {
    label: 'Partially Published',
    bg: 'bg-amber-50 dark:bg-amber-950/40',
    text: 'text-amber-700 dark:text-amber-300',
    dot: 'bg-amber-500',
  },
  retrying: {
    label: 'Retrying',
    bg: 'bg-orange-50 dark:bg-orange-950/40',
    text: 'text-orange-700 dark:text-orange-300',
    dot: 'bg-orange-500',
    pulse: true,
  },
  failed: {
    label: 'Failed',
    bg: 'bg-rose-50 dark:bg-rose-950/40',
    text: 'text-rose-700 dark:text-rose-300',
    dot: 'bg-rose-500',
  },
  cancelled: {
    label: 'Cancelled',
    bg: 'bg-slate-100 dark:bg-slate-800',
    text: 'text-slate-500 dark:text-slate-400',
    dot: 'bg-slate-400',
  },
};

export function PublicationStatusBadge({
  status,
  className,
}: PublicationStatusBadgeProps) {
  const config = PUBLICATION_CONFIG[status.toLowerCase()] || {
    label: status,
    bg: 'bg-slate-100 dark:bg-slate-800',
    text: 'text-slate-700 dark:text-slate-300',
    dot: 'bg-slate-400',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold tracking-wide',
        config.bg,
        config.text,
        className
      )}
    >
      <span
        className={cn(
          'h-1.5 w-1.5 rounded-full shrink-0',
          config.dot,
          config.pulse && 'animate-ping'
        )}
      />
      <span><UiText v={config.label} /></span>
    </span>
  );
}
