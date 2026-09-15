'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '../../../lib/auth/auth-store';
import { authApi } from '../../../lib/api/auth';
import { Button, Input } from '@voxera/ui';
import { AuthShell } from '../../../components/layout/auth-shell';

export default function RegisterPage() {
  const router = useRouter();
  const { login } = useAuthStore();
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
      title="Create your account"
      subtitle="Start publishing across social from one workspace."
      footer={
        <p className="text-center text-sm text-slate-500 dark:text-slate-400">
          Already have an account?{' '}
          <Link href="/login" className="font-semibold text-indigo-600 hover:text-indigo-500 dark:text-indigo-400">
            Sign in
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
        <div className="grid grid-cols-2 gap-3">
          <Input label="First name" placeholder="Jane" required value={firstName} onChange={(e) => setFirstName(e.target.value)} />
          <Input label="Last name" placeholder="Doe" required value={lastName} onChange={(e) => setLastName(e.target.value)} />
        </div>
        <Input
          label="Email"
          type="email"
          placeholder="jane@company.com"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <Input
          label="Password"
          type="password"
          placeholder="••••••••"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          helperText="At least 8 characters."
        />
        <Button type="submit" variant="default" size="md" className="w-full" isLoading={isLoading}>
          Get started
        </Button>
      </form>
    </AuthShell>
  );
}
