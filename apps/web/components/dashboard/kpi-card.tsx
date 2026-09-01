'use client';

import * as React from 'react';
import Link from 'next/link';

export interface KpiCardProps {
  title: string;
  value: number | string;
  href?: string;
  icon: React.ReactNode;
  variant?: 'default' | 'success' | 'warning' | 'error';
}

export function KpiCard({
  title,
  value,
  href,
  icon,
  variant = 'default',
}: KpiCardProps) {
  const variantStyles = {
    default: 'bg-slate-50 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
    success: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400',
    warning: 'bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400',
    error: 'bg-rose-50 text-rose-600 dark:bg-rose-950/50 dark:text-rose-400',
  };

  const content = (
    <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-slate-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
      <div className="space-y-1">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          {title}
        </span>
        <div className="text-2xl font-black text-slate-900 dark:text-white">
          {value}
        </div>
      </div>

      <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${variantStyles[variant]}`}>
        {icon}
      </div>
    </div>
  );

  if (href) {
    return <Link href={href}>{content}</Link>;
  }

  return content;
}
