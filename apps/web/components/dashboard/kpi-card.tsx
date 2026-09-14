'use client';

import * as React from 'react';
import Link from 'next/link';

export interface KpiCardProps {
  title: string;
  value: number | string;
  href?: string;
  icon: React.ReactNode;
  variant?: 'default' | 'success' | 'warning' | 'error';
  subtitle?: string;
}

export function KpiCard({
  title,
  value,
  href,
  icon,
  variant = 'default',
  subtitle,
}: KpiCardProps) {
  const variantStyles = {
    default: 'bg-indigo-50/80 text-indigo-600 dark:bg-indigo-950/40 dark:text-indigo-400 border border-indigo-100 dark:border-indigo-900/40',
    success: 'bg-emerald-50/80 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-100 dark:border-emerald-900/40',
    warning: 'bg-amber-50/80 text-amber-600 dark:bg-amber-950/40 dark:text-amber-400 border border-amber-100 dark:border-amber-900/40',
    error: 'bg-rose-50/80 text-rose-600 dark:bg-rose-950/40 dark:text-rose-400 border border-rose-100 dark:border-rose-900/40',
  };

  const content = (
    <div className="group relative flex items-center justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-md dark:border-slate-800/90 dark:bg-slate-900/90 dark:hover:border-indigo-500/40 overflow-hidden">
      <div className="space-y-1">
        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
          {title}
        </span>
        <div className="text-2xl font-black tracking-tight text-slate-900 dark:text-white">
          {value}
        </div>
        {subtitle && (
          <p className="text-[10px] text-slate-400 dark:text-slate-500">{subtitle}</p>
        )}
      </div>

      <div className={`flex h-11 w-11 items-center justify-center rounded-xl shadow-xs transition-transform group-hover:scale-105 ${variantStyles[variant]}`}>
        {icon}
      </div>
    </div>
  );

  if (href) {
    return <Link href={href}>{content}</Link>;
  }

  return content;
}
