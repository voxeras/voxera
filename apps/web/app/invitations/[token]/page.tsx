'use client';

import { T } from '@/components/i18n/t';
import { useI18n } from '@/lib/i18n/provider';
import * as React from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuthStore } from '../../../lib/auth/auth-store';
import { useTenantStore } from '../../../lib/tenant/tenant-store';
import { organizationsApi } from '../../../lib/api/organizations';
import { Button, Spinner, Badge } from '@voxera/ui';
import { AuthShell } from '../../../components/layout/auth-shell';

export default function AcceptInvitationPage() {
  const { t } = useI18n();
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
      <AuthShell title={t('ui.invitationsToken.teamInvitation')} subtitle="Loading the invite details.">
        <div className="flex flex-col items-center gap-3 py-6">
          <Spinner size="lg" color="primary" />
          <p className="text-sm text-slate-500 dark:text-slate-400"><T k="ui.invitationsToken.loadingInvitation" /></p>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title={t('ui.invitationsToken.youReInvited')}
      subtitle="Join this organization on Voxera to publish and collaborate together."
      footer={
        <p className="text-center text-sm text-slate-500 dark:text-slate-400">
          <Link href="/login" className="font-semibold text-indigo-600 hover:text-indigo-500 dark:text-indigo-400">
            <T k="auth.signIn" />
          </Link>
        </p>
      }
    >
      {error ? (
        <div className="space-y-4">
          <div className="rounded-xl bg-rose-50 px-3 py-2.5 text-sm font-medium text-rose-700 dark:bg-rose-950/50 dark:text-rose-400">
            {error}
          </div>
          <Button variant="outline" size="md" className="w-full" onClick={() => router.push('/home')}>
            <T k="ui.invitationsToken.goToDashboard" />
          </Button>
        </div>
      ) : isSuccess ? (
        <div className="rounded-xl bg-emerald-50 px-3 py-2.5 text-sm font-medium text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300">
          <T k="ui.invitationsToken.invitationAcceptedRedirectingToYour" />
        </div>
      ) : (
        <div className="space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-center dark:border-slate-800 dark:bg-slate-800/50">
            <p className="text-sm text-slate-500 dark:text-slate-400"><T k="ui.invitationsToken.youAposVeBeenInvited" /></p>
            <h2 className="mt-1 text-lg font-semibold tracking-tight text-slate-900 dark:text-white">
              {invitation?.organizationName || 'Organization'}
            </h2>
            <div className="mt-3 flex items-center justify-center gap-2">
              <span className="text-xs text-slate-500"><T k="ui.invitationsToken.role" /></span>
              <Badge variant="outline" size="sm" className="capitalize font-semibold">
                {invitation?.orgRole || 'Member'}
              </Badge>
            </div>
            {invitation?.inviterName && (
              <p className="mt-2 text-[11px] text-slate-400"><T k="ui.invitationsToken.invitedBy" />{' '}{invitation.inviterName}</p>
            )}
          </div>

          {status === 'authenticated' ? (
            <div className="space-y-3">
              <Button
                variant="default"
                size="md"
                className="w-full"
                onClick={handleAccept}
                isLoading={isAccepting}
              >
                <T k="ui.invitationsToken.acceptJoin" />{' '}{invitation?.organizationName || 'team'}
              </Button>
              <p className="text-center text-xs text-slate-400">
                <T k="ui.invitationsToken.loggedInAs" />{' '}<span className="font-semibold text-slate-700 dark:text-slate-300">{user?.email}</span>
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <Link href={`/login?redirect=/invitations/${token}`} className="block w-full">
                <Button variant="default" size="md" className="w-full">
                  <T k="ui.invitationsToken.logInToAccept" />
                </Button>
              </Link>
              <Link href={`/register?redirect=/invitations/${token}`} className="block w-full">
                <Button variant="outline" size="md" className="w-full">
                  <T k="ui.invitationsToken.createAnAccount" />
                </Button>
              </Link>
              <p className="text-center text-xs text-slate-400"><T k="ui.invitationsToken.youNeedAVoxeraAccount" /></p>
            </div>
          )}
        </div>
      )}
    </AuthShell>
  );
}
