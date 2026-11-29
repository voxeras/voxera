'use client';

import { T } from '@/components/i18n/t';
import { useI18n } from '@/lib/i18n/provider';
import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@voxera/ui';
import { privacyApi, type PrivacyExport } from '../../../../lib/api/privacy';
import { organizationsApi } from '../../../../lib/api/organizations';
import { useTenantStore } from '../../../../lib/tenant/tenant-store';
import { usePermission } from '../../../../lib/permissions/use-permission';
import { useAuthStore } from '../../../../lib/auth/auth-store';
import { confirmAction, notify } from '../../../../lib/feedback/notify';
import { QueryErrorState } from '../../../../components/feedback/query-error-state';
import { fmt } from '../../../../lib/i18n/format';

function Section({ title, children, danger }: { title: string; children: React.ReactNode; danger?: boolean }) {
  return (
    <section className={`rounded-2xl border bg-card p-6 ${danger ? 'border-red-200 dark:border-red-900/50' : 'border-line'}`}>
      <h2 className={`text-base font-semibold ${danger ? 'text-red-700 dark:text-red-400' : 'text-ink'}`}>{title}</h2>
      <div className="mt-2 space-y-4 text-sm text-slate-600 dark:text-slate-300">{children}</div>
    </section>
  );
}

const errorText = (err: unknown) => (err instanceof Error && err.message ? err.message : 'Something went wrong. Please try again.');

function ExportSection() {
  const { t } = useI18n();
  const [exportId, setExportId] = React.useState<string | null>(null);
  const request = useMutation({
    mutationFn: privacyApi.requestExport,
    onSuccess: (data) => {
      setExportId(data.exportId);
      notify.success('We’re preparing your export. This page updates when it’s ready.');
    },
    onError: (err) => notify.error(errorText(err)),
  });
  const status = useQuery({
    queryKey: ['privacy-export', exportId],
    queryFn: () => privacyApi.getExport(exportId!),
    enabled: !!exportId,
    refetchInterval: (query) => {
      const s = (query.state.data as PrivacyExport | undefined)?.status;
      return s === 'completed' || s === 'failed' || s === 'expired' ? false : 5000;
    },
  });
  const current = status.data;
  return (
    <Section title={t('ui.settingsPrivacy.downloadYourData')}>
      <p><T k="ui.settingsPrivacy.getACopyOfYour" /></p>
      {current?.status === 'completed' && current.downloadUrl ? (
        <p>
          Your export is ready.{' '}
          <a className="font-semibold text-indigo-600 underline" href={current.downloadUrl}>
            <T k="ui.settingsCompliance.download" />
          </a>
          {current.expiresAt && <span className="text-slate-500"> (link expires {fmt.dateTime(current.expiresAt)})</span>}
        </p>
      ) : current?.status === 'failed' ? (
        <p className="text-red-600"><T k="ui.settingsPrivacy.theExportFailedPleaseTry" /></p>
      ) : exportId ? (
        <p className="text-slate-500"><T k="ui.settingsPrivacy.preparingYourExport" /></p>
      ) : null}
      <Button variant="outline" size="sm" isLoading={request.isPending} onClick={() => request.mutate()}>
        <T k="ui.settingsPrivacy.requestExport" />
      </Button>
    </Section>
  );
}

function DeleteAccountSection() {
  const { t } = useI18n();
  const client = useQueryClient();
  const pending = useQuery({ queryKey: ['privacy-deletion'], queryFn: privacyApi.getPendingDeletion });
  const refresh = () => client.invalidateQueries({ queryKey: ['privacy-deletion'] });
  const request = useMutation({
    mutationFn: () => privacyApi.requestDeletion(),
    onSuccess: () => {
      notify.success('Account deletion scheduled. You have 30 days to cancel.');
      refresh();
    },
    onError: (err) => notify.error(errorText(err)),
  });
  const cancel = useMutation({
    mutationFn: (id: string) => privacyApi.cancelDeletion(id),
    onSuccess: () => {
      notify.success('Deletion cancelled. Your account stays as it is.');
      refresh();
    },
    onError: (err) => notify.error(errorText(err)),
  });

  if (pending.isError) return <QueryErrorState error={pending.error} what="your deletion status" onRetry={() => pending.refetch()} />;
  const request_ = pending.data;
  return (
    <Section title={t('ui.settingsPrivacy.deleteYourAccount')} danger>
      {request_ ? (
        <>
          <p className="font-medium text-red-700 dark:text-red-400">
            Your account will be deleted on {fmt.date(request_.gracePeriodEndsAt, 'long')}.
          </p>
          <p><T k="ui.settingsPrivacy.untilThenYouCanKeep" /></p>
          <Button variant="outline" size="sm" isLoading={cancel.isPending} onClick={() => cancel.mutate(request_.requestId)}>
            <T k="ui.settingsPrivacy.cancelDeletion" />
          </Button>
        </>
      ) : (
        <>
          <p>
            <T k="ui.settingsPrivacy.afterA30DayGrace" />
          </p>
          <Button
            variant="danger"
            size="sm"
            isLoading={request.isPending || pending.isLoading}
            onClick={async () => {
              const ok = await confirmAction({
                title: 'Delete your account?',
                message: 'Deletion happens in 30 days. You can cancel before then from this page.',
                confirmLabel: 'Schedule deletion',
                destructive: true,
              });
              if (ok) request.mutate();
            }}
          >
            <T k="ui.settingsPrivacy.deleteMyAccount" />
          </Button>
        </>
      )}
    </Section>
  );
}

function DeleteOrganizationSection() {
  const { t } = useI18n();
  const router = useRouter();
  const org = useTenantStore((s) => s.activeOrganization);
  const resetTenant = useTenantStore((s) => s.resetTenantState);
  const { orgRole } = usePermission();
  const [typed, setTyped] = React.useState('');
  const orgId = (org?._id || (org as { id?: string } | null)?.id) as string | undefined;
  const remove = useMutation({
    mutationFn: () => organizationsApi.delete(orgId!),
    onSuccess: () => {
      notify.success(`${org?.name} was deleted. It will be permanently erased in 30 days.`);
      resetTenant();
      router.push('/onboarding');
    },
    onError: (err) => notify.error(errorText(err)),
  });
  if (!org || orgRole !== 'owner') return null;
  return (
    <Section title={`Delete ${org.name}`} danger>
      <p>
        <T k="ui.settingsPrivacy.everyoneLosesAccessStraightAway" />
      </p>
      <label className="block space-y-1.5">
        <span className="text-xs font-semibold"><T k="ui.settingsPrivacy.typeTheOrganizationNameTo" /></span>
        <input
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          className="w-full max-w-sm rounded-xl border border-line bg-white px-3 py-2 text-sm dark:bg-slate-900"
          aria-label={t('ui.settingsPrivacy.organizationName')}
        />
      </label>
      <Button variant="danger" size="sm" disabled={typed !== org.name} isLoading={remove.isPending} onClick={() => remove.mutate()}>
        <T k="ui.settingsPrivacy.deleteOrganization" />
      </Button>
    </Section>
  );
}

export default function PrivacySettingsPage() {
  const user = useAuthStore((s) => s.user);
  return (
    <div className="max-w-3xl space-y-6">
      <p className="text-sm text-slate-500">
        <T k="ui.settingsPrivacy.signedInAs" />{' '}{user?.email}. Read how we handle data in our{' '}
        <Link href="/privacy" className="font-medium text-indigo-600 underline">
          <T k="legal.privacy" />
        </Link>
        .
      </p>
      <ExportSection />
      <DeleteAccountSection />
      <DeleteOrganizationSection />
    </div>
  );
}
