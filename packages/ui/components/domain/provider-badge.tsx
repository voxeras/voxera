import * as React from 'react';
import { cn } from '../../utils/cn';
import type { SocialProviderType } from '@voxera/types';

export interface ProviderBadgeProps {
  provider: SocialProviderType | string;
  variant?: 'compact' | 'full';
  status?: 'active' | 'token_expired' | 'disconnected' | 'error' | 'pending';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const PROVIDER_METADATA: Record<
  string,
  { name: string; color: string; bgColor: string; darkBgColor: string; textColor: string }
> = {
  facebook: {
    name: 'Facebook',
    color: '#1877F2',
    bgColor: 'bg-blue-50',
    darkBgColor: 'dark:bg-blue-950/40',
    textColor: 'text-blue-700 dark:text-blue-300',
  },
  instagram: {
    name: 'Instagram',
    color: '#E4405F',
    bgColor: 'bg-pink-50',
    darkBgColor: 'dark:bg-pink-950/40',
    textColor: 'text-pink-700 dark:text-pink-300',
  },
  meta: {
    name: 'Meta',
    color: '#0668E1',
    bgColor: 'bg-blue-50',
    darkBgColor: 'dark:bg-blue-950/40',
    textColor: 'text-blue-700 dark:text-blue-300',
  },
  linkedin: {
    name: 'LinkedIn',
    color: '#0A66C2',
    bgColor: 'bg-sky-50',
    darkBgColor: 'dark:bg-sky-950/40',
    textColor: 'text-sky-700 dark:text-sky-300',
  },
  twitter: {
    name: 'X (Twitter)',
    color: '#000000',
    bgColor: 'bg-slate-100',
    darkBgColor: 'dark:bg-slate-800',
    textColor: 'text-slate-800 dark:text-slate-200',
  },
  x: {
    name: 'X',
    color: '#000000',
    bgColor: 'bg-slate-100',
    darkBgColor: 'dark:bg-slate-800',
    textColor: 'text-slate-800 dark:text-slate-200',
  },
  youtube: {
    name: 'YouTube',
    color: '#FF0000',
    bgColor: 'bg-red-50',
    darkBgColor: 'dark:bg-red-950/40',
    textColor: 'text-red-700 dark:text-red-300',
  },
  tiktok: {
    name: 'TikTok',
    color: '#000000',
    bgColor: 'bg-neutral-100',
    darkBgColor: 'dark:bg-neutral-800',
    textColor: 'text-neutral-900 dark:text-neutral-100',
  },
  pinterest: {
    name: 'Pinterest',
    color: '#BD081C',
    bgColor: 'bg-red-50',
    darkBgColor: 'dark:bg-red-950/40',
    textColor: 'text-red-700 dark:text-red-300',
  },
  threads: {
    name: 'Threads',
    color: '#000000',
    bgColor: 'bg-slate-100',
    darkBgColor: 'dark:bg-slate-800',
    textColor: 'text-slate-900 dark:text-slate-100',
  },
  bluesky: {
    name: 'Bluesky',
    color: '#1185FE',
    bgColor: 'bg-sky-50',
    darkBgColor: 'dark:bg-sky-950/40',
    textColor: 'text-sky-700 dark:text-sky-300',
  },
  reddit: {
    name: 'Reddit',
    color: '#FF4500',
    bgColor: 'bg-orange-50',
    darkBgColor: 'dark:bg-orange-950/40',
    textColor: 'text-orange-700 dark:text-orange-300',
  },
  google_business: {
    name: 'Google Business',
    color: '#4285F4',
    bgColor: 'bg-blue-50',
    darkBgColor: 'dark:bg-blue-950/40',
    textColor: 'text-blue-700 dark:text-blue-300',
  },
  mastodon: {
    name: 'Mastodon',
    color: '#6364FF',
    bgColor: 'bg-violet-50',
    darkBgColor: 'dark:bg-violet-950/40',
    textColor: 'text-violet-700 dark:text-violet-300',
  },
  whatsapp: {
    name: 'WhatsApp',
    color: '#25D366',
    bgColor: 'bg-emerald-50',
    darkBgColor: 'dark:bg-emerald-950/40',
    textColor: 'text-emerald-700 dark:text-emerald-300',
  },
  telegram: {
    name: 'Telegram',
    color: '#229ED9',
    bgColor: 'bg-sky-50',
    darkBgColor: 'dark:bg-sky-950/40',
    textColor: 'text-sky-700 dark:text-sky-300',
  },
};

export function ProviderBadge({
  provider,
  variant = 'full',
  status,
  className,
}: ProviderBadgeProps) {
  const meta = PROVIDER_METADATA[provider.toLowerCase()] || {
    name: provider,
    color: '#6366F1',
    bgColor: 'bg-slate-100',
    darkBgColor: 'dark:bg-slate-800',
    textColor: 'text-slate-700 dark:text-slate-300',
  };

  const statusIndicator = status ? (
    <span
      className={cn(
        'h-1.5 w-1.5 rounded-full shrink-0',
        status === 'active' && 'bg-success-500',
        status === 'token_expired' && 'bg-warning-500',
        status === 'disconnected' && 'bg-slate-400',
        status === 'error' && 'bg-error-500',
        status === 'pending' && 'bg-amber-400'
      )}
    />
  ) : null;

  if (variant === 'compact') {
    return (
      <span
        title={`${meta.name}${status ? ` (${status})` : ''}`}
        className={cn(
          'inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-semibold tracking-wide border border-black/5 dark:border-white/10',
          meta.bgColor,
          meta.darkBgColor,
          meta.textColor,
          className
        )}
      >
        {statusIndicator}
        <span>{meta.name[0]}</span>
      </span>
    );
  }

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold tracking-wide border border-black/5 dark:border-white/10',
        meta.bgColor,
        meta.darkBgColor,
        meta.textColor,
        className
      )}
    >
      {statusIndicator}
      <span>{meta.name}</span>
    </span>
  );
}
