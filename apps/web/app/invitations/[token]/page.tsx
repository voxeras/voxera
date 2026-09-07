'use client';

import * as React from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuthStore } from '../../../lib/auth/auth-store';
import { useTenantStore } from '../../../lib/tenant/tenant-store';
import { organizationsApi } from '../../../lib/api/organizations';
import { Button, Spinner, Badge } from '@voxera/ui';

export default function AcceptInvitationPage() {
  const params = useParams();
  const router = useRouter();
  const token = typeof params?.token === 'string' ? params.token : '';

  const { status, user } = useAuthStore();
  const { setActiveOrganization } = useTenantStore();

  const [invitation, setInvitation] = React.useState<any>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [isAccepting, setIsAccepting] = React.useState(false);
  const [isSuccess, setIsSuccess] = React.useState(false);

  React.useEffect(() => {
    if (!token) {
      setError('Invalid invitation link');
      setIsLoading(false);
      return;
    }

    organizationsApi
      .getInvitationByToken(token)
      .then((res: any) => {
        setInvitation(res.invitation || res);
      })
      .catch((err) => {
        setError(err.message || 'This invitation is invalid, expired, or has already been accepted.');
      })
      .finally(() => {
        setIsLoading(false);
      });
  }, [token]);

  const handleAccept = async () => {
    setIsAccepting(true);
    setError(null);

    try {
      const res = await organizationsApi.acceptInvitation(token);
      setIsSuccess(true);

      // Load organization details and redirect to dashboard
      if (res.organizationId) {
        try {
          const org = await organizationsApi.getById(res.organizationId);
          setActiveOrganization(org);
        } catch {
          // Ignore if fetching single org fails
        }
      }

      setTimeout(() => {
        router.push('/home');
      }, 1500);
    } catch (err: any) {
      setError(err.message || 'Failed to accept invitation');
      setIsAccepting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4 dark:bg-slate-950">
        <div className="flex flex-col items-center gap-3">
          <Spinner size="lg" color="primary" />
          <p className="text-xs text-slate-500">Loading invitation...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 p-4 dark:bg-slate-950">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        {/* Brand Header */}
        <div className="flex flex-col items-center text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-600 font-bold text-xl text-white shadow-md">
            V
          </div>
          <h1 className="mt-4 text-2xl font-black tracking-tight text-slate-900 dark:text-white">
            Voxera Team Invite
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Collaborative social media management platform
          </p>
        </div>

        {error ? (
          <div className="mt-6 space-y-4">
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-center text-xs text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300">
              <p className="font-semibold">{error}</p>
            </div>
            <Button
              variant="outline"
              size="md"
              className="w-full"
              onClick={() => router.push('/home')}
            >
              Go to Dashboard
            </Button>
          </div>
        ) : isSuccess ? (
          <div className="mt-6 space-y-4 text-center">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300">
              <p className="font-bold text-sm">🎉 Invitation Accepted!</p>
              <p className="mt-1">Redirecting you to the workspace dashboard...</p>
            </div>
          </div>
        ) : (
          <div className="mt-6 space-y-6">
            {/* Invitation Details Card */}
            <div className="rounded-xl border border-slate-100 bg-slate-50 p-4 text-center dark:border-slate-800 dark:bg-slate-800/50">
              <p className="text-xs text-slate-500">You've been invited to join</p>
              <h2 className="mt-1 text-lg font-bold text-slate-900 dark:text-white">
                {invitation?.organizationName || 'Organization'}
              </h2>
              <div className="mt-3 flex items-center justify-center gap-2">
                <span className="text-xs text-slate-500">Role:</span>
                <Badge variant="outline" size="sm" className="capitalize font-semibold">
                  {invitation?.orgRole || 'Member'}
                </Badge>
              </div>
              {invitation?.inviterName && (
                <p className="mt-2 text-[11px] text-slate-400">
                  Invited by {invitation.inviterName}
                </p>
              )}
            </div>

            {/* Action Buttons */}
            {status === 'authenticated' ? (
              <div className="space-y-3">
                <Button
                  variant="default"
                  size="md"
                  className="w-full font-bold shadow-sm"
                  onClick={handleAccept}
                  isLoading={isAccepting}
                >
                  Accept & Join {invitation?.organizationName || 'Team'}
                </Button>
                <p className="text-center text-[11px] text-slate-400">
                  Logged in as <span className="font-semibold text-slate-700 dark:text-slate-300">{user?.email}</span>
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                <Link href={`/login?redirect=/invitations/${token}`} className="block w-full">
                  <Button variant="default" size="md" className="w-full font-bold">
                    Log in to Accept
                  </Button>
                </Link>
                <Link href={`/register?redirect=/invitations/${token}`} className="block w-full">
                  <Button variant="outline" size="md" className="w-full">
                    Create New Account
                  </Button>
                </Link>
                <p className="text-center text-[11px] text-slate-400">
                  You need a Voxera account to accept this team invite.
                </p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
