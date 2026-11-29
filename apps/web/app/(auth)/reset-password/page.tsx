'use client';

import * as React from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { authApi } from '../../../lib/api/auth';
import { Button, Input } from '@voxera/ui';
import { AuthShell } from '../../../components/layout/auth-shell';
import { useI18n } from '../../../lib/i18n/provider';

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token') || '';
  const { t } = useI18n();
  const [password, setPassword] = React.useState('');
  const [confirmPassword, setConfirmPassword] = React.useState('');
  const [isLoading, setIsLoading] = React.useState(false);
  const [isSuccess, setIsSuccess] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== confirmPassword) {
      setError(t('auth.passwordsMismatch'));
      return;
    }
    if (!token) {
      setError(t('auth.resetMissing'));
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      await authApi.resetPassword(token, password);
      setIsSuccess(true);
    } catch (err: any) {
      setError(err.message || t('auth.resetFailed'));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthShell
      title={t('auth.resetTitle')}
      subtitle={t('auth.resetSubtitle')}
      footer={
        <p className="text-center text-sm text-slate-500 dark:text-slate-400">
          {t('auth.resetRemembered')}{' '}
          <Link href="/login" className="font-semibold text-indigo-600 hover:text-indigo-500 dark:text-indigo-400">
            {t('auth.signInLink')}
          </Link>
        </p>
      }
    >
      {isSuccess ? (
        <div className="space-y-4">
          <div className="rounded-xl bg-emerald-50 px-3 py-2.5 text-sm font-medium text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300">
            {t('auth.resetSuccess')}
          </div>
          <Link href="/login">
            <Button variant="default" size="md" className="w-full">
              {t('auth.signIn')}
            </Button>
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="rounded-xl bg-rose-50 px-3 py-2.5 text-sm font-medium text-rose-700 dark:bg-rose-950/50 dark:text-rose-400">
              {error}
            </div>
          )}
          <Input
            label={t('auth.newPassword')}
            type="password"
            placeholder="••••••••"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <Input
            label={t('auth.confirmPassword')}
            type="password"
            placeholder="••••••••"
            required
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
          />
          <Button type="submit" variant="default" size="md" className="w-full" isLoading={isLoading}>
            {t('auth.resetButton')}
          </Button>
        </form>
      )}
    </AuthShell>
  );
}

export default function ResetPasswordPage() {
  return (
    <React.Suspense fallback={<div className="min-h-screen bg-canvas" />}>
      <ResetPasswordForm />
    </React.Suspense>
  );
}
