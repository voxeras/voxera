'use client';

import * as React from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { authApi } from '../../../lib/api/auth';
import { Button, Spinner } from '@voxera/ui';
import { AuthShell } from '../../../components/layout/auth-shell';
import { useI18n } from '../../../lib/i18n/provider';

function VerifyEmailContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token');
  const { t } = useI18n();
  const [status, setStatus] = React.useState<'verifying' | 'success' | 'error'>('verifying');
  const [message, setMessage] = React.useState<string>(t('auth.verifyProgress'));

  React.useEffect(() => {
    if (!token) {
      setStatus('error');
      setMessage(t('auth.verifyMissing'));
      return;
    }

    authApi
      .verifyEmail(token)
      .then((res) => {
        setStatus('success');
        setMessage(res.message || t('auth.verifyOk'));
      })
      .catch((err) => {
        setStatus('error');
        setMessage(err.message || t('auth.verifyFail'));
      });
  }, [token, t]);

  const title =
    status === 'verifying' ? t('auth.verifyTitle') : status === 'success' ? t('auth.verifySuccessTitle') : t('auth.verifyFailTitle');
  const subtitle =
    status === 'verifying'
      ? t('auth.verifyWait')
      : status === 'success'
        ? t('auth.verifyReady')
        : t('auth.verifyExpired');

  return (
    <AuthShell
      title={title}
      subtitle={subtitle}
      footer={
        <p className="text-center text-sm text-slate-500 dark:text-slate-400">
          <Link href="/login" className="font-semibold text-indigo-600 hover:text-indigo-500 dark:text-indigo-400">
            {t('auth.backToSignIn')}
          </Link>
        </p>
      }
    >
      {status === 'verifying' && (
        <div className="flex flex-col items-center gap-3 py-6">
          <Spinner size="lg" color="primary" />
          <p className="text-sm text-slate-600 dark:text-slate-400">{message}</p>
        </div>
      )}

      {status === 'success' && (
        <div className="space-y-4">
          <p className="text-sm text-slate-500 dark:text-slate-400">{message}</p>
          <Link href="/login">
            <Button variant="default" size="md" className="w-full">
              {t('auth.continueSignIn')}
            </Button>
          </Link>
        </div>
      )}

      {status === 'error' && (
        <div className="space-y-4">
          <div className="rounded-xl bg-rose-50 px-3 py-2.5 text-sm font-medium text-rose-700 dark:bg-rose-950/50 dark:text-rose-400">
            {message}
          </div>
          <Link href="/login">
            <Button variant="outline" size="md" className="w-full">
              {t('auth.returnSignIn')}
            </Button>
          </Link>
        </div>
      )}
    </AuthShell>
  );
}

export default function VerifyEmailPage() {
  return (
    <React.Suspense fallback={<div className="min-h-screen bg-canvas" />}>
      <VerifyEmailContent />
    </React.Suspense>
  );
}
