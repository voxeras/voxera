'use client';

import * as React from 'react';
import { useAuthStore } from '../../../../lib/auth/auth-store';
import { authApi } from '../../../../lib/api/auth';
import { Avatar, Badge, Button } from '@voxera/ui';

export default function ProfileSettingsPage() {
  const { user } = useAuthStore();
  const [resending, setResending] = React.useState(false);
  const [resendStatus, setResendStatus] = React.useState<string | null>(null);

  if (!user) {
    return null;
  }

  const fullName = `${user.firstName || ''} ${user.lastName || ''}`.trim() || 'Voxera User';

  const handleResendVerification = async () => {
    if (!user.email) return;
    setResending(true);
    setResendStatus(null);
    try {
      await authApi.resendVerificationEmail(user.email);
      setResendStatus('Verification email sent! Please check your inbox.');
    } catch (err: any) {
      setResendStatus(err.message || 'Failed to resend verification email');
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="space-y-6">
      {resendStatus && (
        <div className="rounded-xl border border-primary-200 bg-primary-50 p-3 text-xs font-semibold text-primary-800 dark:border-primary-900/50 dark:bg-primary-950/40 dark:text-primary-300">
          {resendStatus}
        </div>
      )}

      {/* Profile Overview Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <Avatar name={fullName} src={user.avatar || undefined} size="lg" />
          <div className="space-y-1">
            <h2 className="text-lg font-semibold tracking-tight text-slate-900 dark:text-white">
              {fullName}
            </h2>
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span>{user.email}</span>
              <span>•</span>
              <Badge variant={user.emailVerified ? 'success' : 'warning'} size="sm">
                {user.emailVerified ? 'Verified' : 'Unverified Email'}
              </Badge>
            </div>
            <span className="block text-[11px] text-slate-400">
              Platform Role: <span className="capitalize">{user.platformRole || 'user'}</span>
            </span>
          </div>
        </div>

        {!user.emailVerified && (
          <div className="mt-5 flex items-center justify-between rounded-xl bg-amber-50 p-4 dark:bg-amber-950/30">
            <div className="space-y-0.5">
              <span className="text-xs font-bold text-amber-900 dark:text-amber-300">
                Email verification required
              </span>
              <p className="text-xs text-amber-700/80 dark:text-amber-400">
                Please verify your email address to unlock invitations and organization creation.
              </p>
            </div>

            <Button
              variant="outline"
              size="sm"
              isLoading={resending}
              onClick={handleResendVerification}
              className="border-amber-300 text-amber-700 hover:bg-amber-100 dark:border-amber-800 dark:text-amber-300"
            >
              Resend Link
            </Button>
          </div>
        )}
      </div>

      {/* Account Details */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
          Account Metadata
        </h3>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 text-xs">
          <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-950/40">
            <span className="text-slate-400 block mb-1">Timezone</span>
            <span className="font-semibold text-slate-800 dark:text-slate-200">
              {user.timezone || 'UTC'}
            </span>
          </div>

          <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-950/40">
            <span className="text-slate-400 block mb-1">Locale</span>
            <span className="font-semibold text-slate-800 dark:text-slate-200">
              {user.locale || 'en-US'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
