'use client';

import * as React from 'react';
import Link from 'next/link';
import { Button } from '@voxera/ui';
import { ThemeToggle } from '../components/layout/theme-toggle';
import { useAuthStore } from '../lib/auth/auth-store';

export default function Page() {
  const { user, status, isInitialized, bootstrap, logout } = useAuthStore();

  React.useEffect(() => {
    if (!isInitialized) {
      bootstrap();
    }
  }, [isInitialized, bootstrap]);

  const isAuthenticated = isInitialized && status === 'authenticated';

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 transition-colors">
      <header className="w-full max-w-6xl mx-auto px-6 py-6 flex justify-between items-center">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary-600 font-bold text-white shadow-md">
            V
          </div>
          <span className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
            Voxera
          </span>
        </div>

        <div className="flex items-center gap-3">
          <ThemeToggle />
          {isAuthenticated ? (
            <>
              <span className="text-sm font-medium text-slate-700 dark:text-slate-300 hidden sm:inline">
                Welcome, {user?.firstName || 'User'}
              </span>
              <Link href="/home">
                <Button variant="default" size="sm">
                  Dashboard
                </Button>
              </Link>
              <Button variant="ghost" size="sm" onClick={() => logout()}>
                Sign Out
              </Button>
            </>
          ) : (
            <>
              <Link href="/login">
                <Button variant="ghost" size="sm">
                  Sign In
                </Button>
              </Link>
              <Link href="/register">
                <Button variant="default" size="sm">
                  Get Started
                </Button>
              </Link>
            </>
          )}
        </div>
      </header>

      <main className="flex-1 flex flex-col items-center justify-center px-6 text-center max-w-5xl mx-auto py-12">
        <div className="inline-flex items-center gap-2 rounded-full border border-primary-200 bg-primary-50 px-3 py-1 text-xs font-semibold text-primary-700 dark:border-primary-900/50 dark:bg-primary-950/50 dark:text-primary-300 mb-6">
          <span className="h-2 w-2 rounded-full bg-primary-500 animate-pulse" />
          Enterprise Social Media Management
        </div>

        <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight text-slate-900 dark:text-white mb-6">
          Orchestrate Your Social Channels <br className="hidden sm:inline" />
          <span className="bg-gradient-to-r from-primary-600 to-accent-600 bg-clip-text text-transparent">
            With Enterprise Precision
          </span>
        </h1>

        <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 max-w-2xl mb-8">
          Universal multi-platform publishing, timezone-aware scheduling, multi-tier approvals, and team workspace isolation designed for modern marketing teams.
        </p>

        <div className="flex flex-wrap items-center justify-center gap-4 mb-16">
          {isAuthenticated ? (
            <Link href="/home">
              <Button size="lg" className="shadow-lg shadow-primary-500/20">
                Go to Dashboard &rarr;
              </Button>
            </Link>
          ) : (
            <>
              <Link href="/register">
                <Button size="lg" className="shadow-lg shadow-primary-500/20">
                  Start Free Trial
                </Button>
              </Link>
              <Link href="/login">
                <Button variant="outline" size="lg">
                  Launch Dashboard
                </Button>
              </Link>
            </>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 w-full text-left">
          <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl shadow-xs border border-slate-200 dark:border-slate-800">
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-primary-50 text-primary-600 dark:bg-primary-950 dark:text-primary-400">
              <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
              </svg>
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white mb-1.5">Universal Composer</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">Compose once and customize platform-specific variations for Meta, LinkedIn, X, TikTok, YouTube, and Threads.</p>
          </div>

          <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl shadow-xs border border-slate-200 dark:border-slate-800">
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-400">
              <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white mb-1.5">Precision Scheduler</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">Timezone-aware scheduling engine with atomic claiming, idempotency, and automated recovery reconciliation.</p>
          </div>

          <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl shadow-xs border border-slate-200 dark:border-slate-800">
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-violet-50 text-violet-600 dark:bg-violet-950 dark:text-violet-400">
              <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
              </svg>
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white mb-1.5">Multi-Tenant RBAC</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">Enterprise organizations, brand workspace isolation, multi-stage approval workflows, and role-based permissions.</p>
          </div>
        </div>
      </main>

      <footer className="py-8 text-center text-xs text-slate-400 dark:text-slate-600 border-t border-slate-200 dark:border-slate-800">
        &copy; {new Date().getFullYear()} Voxera SaaS. Enterprise Social Media Management Platform.
      </footer>
    </div>
  );
}
