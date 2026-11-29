'use client';

import { T } from '@/components/i18n/t';
import { useI18n } from '@/lib/i18n/provider';
import * as React from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useOrganization, useUpdateOrganization, useDeleteOrganization } from '../../../../../lib/query/hooks/use-organizations';
import { DangerZone } from '../../../../../components/settings/danger-zone';
import { BrandingSettings } from '../../../../../components/settings/branding-settings';
import { BrandKitSettings } from '../../../../../components/settings/brand-kit-settings';
import { Input, Select, Button, Spinner } from '@voxera/ui';
import { notify } from '@/lib/feedback/notify';

export default function OrganizationSettingsPage() {
  const { t } = useI18n();
  const params = useParams();
  const router = useRouter();
  const orgId = params.organizationId as string;

  const { data: org, isLoading } = useOrganization(orgId);
  const updateMutation = useUpdateOrganization();
  const deleteMutation = useDeleteOrganization();

  const [name, setName] = React.useState('');
  const [industry, setIndustry] = React.useState('technology');
  const [billingEmail, setBillingEmail] = React.useState('');
  const [timezone, setTimezone] = React.useState('UTC');
  const [saved, setSaved] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (org) {
      setName(org.name || '');
      setIndustry(org.industry || 'technology');
      setBillingEmail(org.billingEmail || '');
      setTimezone(org.settings?.defaultTimezone || 'UTC');
    }
  }, [org]);

  if (isLoading) {
    return (
      <div className="flex h-96 items-center justify-center">
        <Spinner size="lg" color="primary" />
      </div>
    );
  }

  if (!org) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-lg font-semibold tracking-tight text-slate-900 dark:text-white"><T k="ui.organizationsOrganizationId.organizationNotFound" /></h2>
        <Button variant="outline" size="sm" className="mt-4" onClick={() => router.push('/organizations')}>
          <T k="ui.organizationsOrganizationId.returnToOrganizations" />
        </Button>
      </div>
    );
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Organization name is required');
      return;
    }

    setError(null);
    try {
      await updateMutation.mutateAsync({
        orgId,
        data: {
          name: name.trim(),
          industry,
          billingEmail: billingEmail.trim() || undefined,
          timezone,
        },
      });
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch (err: any) {
      setError(err.message || 'Failed to update organization');
    }
  };

  const handleDelete = async () => {
    try {
      await deleteMutation.mutateAsync(orgId);
      router.push('/organizations');
    } catch (err: any) {
      notify.error(err.message || 'Failed to delete organization');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => router.push(`/organizations/${orgId}`)}>
            ← Back
          </Button>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
            <T k="ui.organizationsOrganizationIdSettings.organizationSettings" />{' '}{org.name}
          </h1>
        </div>
      </div>

      {saved && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300">
          ✓ Organization settings saved successfully.
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300">
          {error}
        </div>
      )}

      <form onSubmit={handleSave} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
          <T k="ui.organizationsOrganizationIdSettings.generalOrganizationInfo" />
        </h3>

        <Input
          label={t('ui.organizationsOrganizationIdSettings.organizationName')}
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Select
            label={t('ui.organizationsOrganizationIdSettings.industry')}
            value={industry}
            onChange={(e: any) => setIndustry(e.target.value)}
            options={[
              { value: 'technology', label: 'Technology / SaaS' },
              { value: 'agency', label: 'Marketing Agency' },
              { value: 'ecommerce', label: 'E-Commerce / Retail' },
              { value: 'media', label: 'Media & Publishing' },
              { value: 'other', label: 'Other Industry' },
            ]}
          />

          <Select
            label={t('ui.organizationsOrganizationIdSettings.defaultTimezone')}
            value={timezone}
            onChange={(e: any) => setTimezone(e.target.value)}
            options={[
              { value: 'UTC', label: 'UTC' },
              { value: 'America/New_York', label: 'Eastern Time (ET)' },
              { value: 'America/Los_Angeles', label: 'Pacific Time (PT)' },
              { value: 'Europe/London', label: 'London (GMT)' },
              { value: 'Asia/Tokyo', label: 'Tokyo (JST)' },
            ]}
          />
        </div>

        <Input
          label={t('ui.organizationsOrganizationIdSettings.billingEmail')}
          type="email"
          value={billingEmail}
          onChange={(e) => setBillingEmail(e.target.value)}
        />

        <div className="flex justify-end pt-2">
          <Button variant="default" size="sm" type="submit" isLoading={updateMutation.isPending}>
            <T k="ui.organizationsOrganizationIdSettings.saveChanges" />
          </Button>
        </div>
      </form>

      <BrandKitSettings organization={org} />
      <BrandingSettings organization={org} />

      <DangerZone
        title={t('ui.organizationsOrganizationId.deleteOrganization')}
        description={`Permanently delete "${org.name}" and all associated workspaces, accounts, and scheduled publications.`}
        actionLabel="Delete Organization"
        confirmTextRequired={org.name}
        onConfirm={handleDelete}
        isLoading={deleteMutation.isPending}
      />
    </div>
  );
}
