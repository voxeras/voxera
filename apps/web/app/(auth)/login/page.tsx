'use client';

import { T } from '@/components/i18n/t';
import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '../../../lib/auth/auth-store';
import { authApi } from '../../../lib/api/auth';
import { Button, Input } from '@voxera/ui';
import { AuthShell } from '../../../components/layout/auth-shell';
import { useI18n } from '../../../lib/i18n/provider';

export default function LoginPage() {
  const router = useRouter();
  const { login } = useAuthStore();
  const { t } = useI18n();
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [orgSlug, setOrgSlug] = React.useState('');
  const [showSso, setShowSso] = React.useState(false);
  const [isLoading, setIsLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    try {
      const response = await authApi.login({ email, password });
      login(response.user, response.accessToken);
      const landing = typeof window !== 'undefined' ? window.localStorage.getItem('voxera_landing') : null;
      router.push(landing === '/calendar' || landing === '/planner' || landing === '/inbox' ? landing : '/home');
    } catch (err: any) {
      setError(err.message || t('auth.invalid'));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthShell
      title={t('auth.welcome')}
      subtitle={t('auth.signInSubtitle')}
      footer={
        <p className="text-center text-sm text-slate-500 dark:text-slate-400">
          {t('auth.noAccount')}{' '}
          <Link href="/register" className="font-semibold text-indigo-600 hover:text-indigo-500 dark:text-indigo-400">
            {t('auth.createOne')}
          </Link>
        </p>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-xl bg-rose-50 px-3 py-2.5 text-sm font-medium text-rose-700 dark:bg-rose-950/50 dark:text-rose-400">
            {error}
          </div>
        )}
        <Input
          label={t('auth.email')}
          type="email"
          placeholder={t('ui.forgotPassword.youCompanyCom')}
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <Input
          label={t('auth.password')}
          type="password"
          placeholder="••••••••"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <div className="flex justify-end">
          <Link href="/forgot-password" className="text-xs font-medium text-indigo-600 hover:text-indigo-500 dark:text-indigo-400">
            {t('auth.forgot')}
          </Link>
        </div>
        <Button type="submit" variant="default" size="md" className="w-full" isLoading={isLoading}>
          {t('auth.signIn')}
        </Button>
        <div className="pt-2">
          {showSso ? (
            <div className="space-y-3">
              <Input
                label={t('ui.login.organizationSlug')}
                placeholder={t('ui.login.acme')}
                value={orgSlug}
                onChange={(e) => setOrgSlug(e.target.value)}
              />
              <Button
                type="button"
                variant="outline"
                size="md"
                className="w-full"
                onClick={() => {
                  const slug = orgSlug.trim();
                  if (!slug) {
                    setError('Enter the organization slug for SSO.');
                    return;
                  }
                  const base = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
                  window.location.href = `${base}/api/v1/enterprise/sso/login/${encodeURIComponent(slug)}`;
                }}
              >
                <T k="ui.login.continueWithSso" />
              </Button>
            </div>
          ) : (
            <Button type="button" variant="outline" size="md" className="w-full" onClick={() => setShowSso(true)}>
              <T k="ui.login.continueWithSso" />
            </Button>
          )}
        </div>
      </form>
    </AuthShell>
  );
}
