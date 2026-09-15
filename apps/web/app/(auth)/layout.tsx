'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '../../lib/auth/auth-store';

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { status, isInitialized } = useAuthStore();

  React.useEffect(() => {
    if (isInitialized && status === 'authenticated') {
      router.replace('/home');
    }
  }, [isInitialized, status, router]);

  // While checking auth or if already authenticated, show a clean loading screen
  if (!isInitialized || status === 'loading' || status === 'authenticated') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f6f7fb] dark:bg-slate-950">
        <div className="flex flex-col items-center gap-3">
          <div className="h-9 w-9 animate-spin rounded-full border-2 border-indigo-200 border-t-indigo-600" />
          <span className="text-sm font-medium text-slate-500 dark:text-slate-400">Loading Voxera</span>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
