'use client';

import * as React from 'react';
import Link from 'next/link';
import { LanguageMenu, ThemeToggle } from './theme-toggle';
import { useI18n } from '../../lib/i18n/provider';

export function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  const { t } = useI18n();
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <aside className="relative hidden overflow-hidden bg-slate-950 px-12 py-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="pointer-events-none absolute inset-0">
          <div className="absolute -left-24 -top-24 h-80 w-80 rounded-full bg-indigo-500/30 blur-3xl" />
          <div className="absolute bottom-0 right-0 h-96 w-96 rounded-full bg-violet-600/20 blur-3xl" />
        </div>
        <Link href="/" className="relative z-10 flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-tr from-indigo-500 to-violet-500 text-sm font-semibold shadow-lg shadow-indigo-500/30">
            V
          </span>
          <span className="text-lg font-semibold tracking-tight">{'Voxera'}</span>
        </Link>
        <div className="relative z-10 max-w-md space-y-6">
          <p className="text-3xl font-semibold leading-tight tracking-tight text-balance">
            {t('auth.hero')}
          </p>
          <ul className="space-y-3 text-sm text-slate-300">
            <li className="flex gap-3">
              <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-indigo-500/20 text-[11px] text-indigo-200">1</span>
              {t('auth.point1')}
            </li>
            <li className="flex gap-3">
              <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-indigo-500/20 text-[11px] text-indigo-200">2</span>
              {t('auth.point2')}
            </li>
            <li className="flex gap-3">
              <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-indigo-500/20 text-[11px] text-indigo-200">3</span>
              {t('auth.point3')}
            </li>
          </ul>
        </div>
        <p className="relative z-10 text-xs text-slate-500">{t('auth.builtFor')}</p>
      </aside>

      <main className="relative flex items-center justify-center bg-canvas px-4 py-10 sm:py-12">
        <div className="absolute right-3 top-3 flex gap-2 sm:right-6 sm:top-6">
          <LanguageMenu />
          <ThemeToggle />
        </div>
        <div className="w-full max-w-[400px] space-y-8">
          <div className="lg:hidden">
            <Link href="/" className="inline-flex items-center gap-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-sm font-semibold text-white">V</span>
              <span className="font-semibold tracking-tight text-slate-900 dark:text-white">{'Voxera'}</span>
            </Link>
          </div>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">{title}</h1>
            <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">{subtitle}</p>
          </div>
          <div className="rounded-2xl border border-line bg-card p-5 shadow-card sm:p-6">
            {children}
          </div>
          {footer}
        </div>
      </main>
    </div>
  );
}
