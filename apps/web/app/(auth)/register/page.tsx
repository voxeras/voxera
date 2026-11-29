'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '../../../lib/auth/auth-store';
import { authApi } from '../../../lib/api/auth';
import { Button, Input } from '@voxera/ui';
import { AuthShell } from '../../../components/layout/auth-shell';
import { useI18n } from '../../../lib/i18n/provider';

export default function RegisterPage() {
  const router = useRouter();
  const { login } = useAuthStore();
  const { t } = useI18n();
  const [firstName, setFirstName] = React.useState('');
  const [lastName, setLastName] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [isLoading, setIsLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    try {
      const response = await authApi.register({
        email,
        password,
        firstName,
        lastName,
      });
      login(response.user, response.accessToken);
      router.push('/home');
    } catch (err: any) {
      setError(err.message || 'Registration failed');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthShell
      title={t('auth.registerTitle')}
      subtitle={t('auth.registerSubtitle')}
      footer={
        <p className="text-center text-sm text-slate-500 dark:text-slate-400">
          {t('auth.haveAccount')}{' '}
          <Link href="/login" className="font-semibold text-indigo-600 hover:text-indigo-500 dark:text-indigo-400">
            {t('auth.signInLink')}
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
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Input label={t('auth.firstName')} placeholder={t('ui.register.jane')} required value={firstName} onChange={(e) => setFirstName(e.target.value)} />
          <Input label={t('auth.lastName')} placeholder={t('ui.register.doe')} required value={lastName} onChange={(e) => setLastName(e.target.value)} />
        </div>
        <Input
          label={t('auth.email')}
          type="email"
          placeholder={t('ui.register.janeCompanyCom')}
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
          helperText={t('auth.passwordHint')}
        />
        <Button type="submit" variant="default" size="md" className="w-full" isLoading={isLoading}>
          {t('auth.createAccount')}
        </Button>
        <p className="text-center text-xs text-slate-500">
          {t('auth.agreeTerms')
            .split(/(\{terms\}|\{privacy\})/)
            .map((part, i) =>
              part === '{terms}' ? (
                <Link key={i} href="/terms" className="underline hover:text-ink">{t('legal.terms')}</Link>
              ) : part === '{privacy}' ? (
                <Link key={i} href="/privacy" className="underline hover:text-ink">{t('legal.privacy')}</Link>
              ) : (
                <React.Fragment key={i}>{part}</React.Fragment>
              )
            )}
        </p>
      </form>
    </AuthShell>
  );
}
