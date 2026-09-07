'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '../../lib/auth/auth-store';

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { status, isInitialized, bootstrap } = useAuthStore();

  React.useEffect(() => {
    if (!isInitialized) {
      bootstrap();
    }
  }, [isInitialized, bootstrap]);

  React.useEffect(() => {
    if (isInitialized && status === 'authenticated') {
      router.replace('/home');
    }
  }, [isInitialized, status, router]);

  // While checking auth or if already authenticated, show a clean loading screen
  if (!isInitialized || status === 'loading' || status === 'authenticated') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-primary-600 border-t-transparent" />
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Loading Voxera...</span>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
