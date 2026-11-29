'use client';

import { T } from '@/components/i18n/t';
import { useI18n } from '@/lib/i18n/provider';
import * as React from 'react';
import { Dialog, Input, Select, Button } from '@voxera/ui';
import { useCreateOrganization } from '../../lib/query/hooks/use-organizations';

export interface CreateOrganizationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (org: any) => void;
}

export function CreateOrganizationModal({
  isOpen,
  onClose,
  onSuccess,
}: CreateOrganizationModalProps) {
  const { t } = useI18n();
  const [name, setName] = React.useState('');
  const [slug, setSlug] = React.useState('');
  const [industry, setIndustry] = React.useState('technology');
  const [billingEmail, setBillingEmail] = React.useState('');
  const [timezone, setTimezone] = React.useState('UTC');
  const [error, setError] = React.useState<string | null>(null);

  const createMutation = useCreateOrganization();

  const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setName(val);
    setSlug(val.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Organization name is required');
      return;
    }

    setError(null);
    try {
      const org = await createMutation.mutateAsync({
        name: name.trim(),
        slug: slug.trim() || undefined,
        industry: industry || undefined,
        billingEmail: billingEmail.trim() || undefined,
        timezone,
      });
      onSuccess?.(org);
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to create organization');
    }
  };

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      title={t('ui.createOrganizationModal.createNewOrganization')}
      description="Organizations are top-level tenant boundaries for teams, workspaces, and billing."
      maxWidth="md"
    >
      <form onSubmit={handleSubmit} className="space-y-4 pt-2">
        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300">
            {error}
          </div>
        )}

        <Input
          label={t('ui.organizationsOrganizationIdSettings.organizationName')}
          placeholder={t('ui.createOrganizationModal.eGAcmeCorporation')}
          value={name}
          onChange={handleNameChange}
          required
        />

        <Input
          label={t('ui.createOrganizationModal.organizationSlugUrlIdentifier')}
          placeholder="acme-corp"
          value={slug}
          onChange={(e) => setSlug(e.target.value)}
        />

        <div className="grid grid-cols-2 gap-3">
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
          label={t('ui.createOrganizationModal.billingEmailOptional')}
          type="email"
          placeholder={t('ui.createOrganizationModal.billingAcmeCom')}
          value={billingEmail}
          onChange={(e) => setBillingEmail(e.target.value)}
        />

        <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
          <Button variant="outline" size="sm" type="button" onClick={onClose}>
            <T k="feedback.cancel" />
          </Button>
          <Button
            variant="default"
            size="sm"
            type="submit"
            isLoading={createMutation.isPending}
          >
            <T k="ui.createOrganizationModal.createOrganization" />
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
