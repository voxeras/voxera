'use client';

import { T } from '@/components/i18n/t';
import { useI18n } from '@/lib/i18n/provider';
import * as React from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Button, Input } from '@voxera/ui';
import type { Organization } from '@voxera/types';
import { organizationsApi } from '../../lib/api/organizations';
import { useHasFeature } from '../../lib/query/hooks/use-entitlements';
import { UpgradePrompt } from '../billing/plan-gate';
import { notify } from '../../lib/feedback/notify';
import { BrandedHeader, PoweredBy, brandAccent } from '../public/branding';

/** White-label settings: what clients see on approval links, the client portal, bio pages and PDFs. */
export function BrandingSettings({ organization }: { organization: Organization }) {
  const { t } = useI18n();
  const { allowed, isLoading } = useHasFeature('branding');
  const queryClient = useQueryClient();
  const current = organization.branding || {};
  const [displayName, setDisplayName] = React.useState(current.displayName || '');
  const [logo, setLogo] = React.useState(organization.logo || '');
  const [color, setColor] = React.useState(current.primaryColor || '#4F46E5');
  const [hidePoweredBy, setHidePoweredBy] = React.useState(Boolean(current.hidePoweredBy));
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  if (isLoading) return null;
  if (!allowed) return <UpgradePrompt feature="branding" />;

  const preview = { name: displayName.trim() || organization.name, logoUrl: logo || null, primaryColor: color, showPoweredBy: !hidePoweredBy };

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    if (logo && !/^https:\/\//.test(logo)) {
      setError('Use an https:// link for the logo.');
      return;
    }
    setSaving(true);
    try {
      await organizationsApi.update(organization._id, {
        logo: logo.trim() || null,
        branding: { displayName: displayName.trim() || null, primaryColor: color, hidePoweredBy },
      } as never);
      queryClient.invalidateQueries({ queryKey: ['organizations'] });
      notify.success('Client branding saved.');
    } catch (err: any) {
      setError(err?.message || "Branding couldn't be saved.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
      <div>
        <h2 className="text-base font-semibold text-ink"><T k="ui.settingsBrandingSettings.clientBranding" /></h2>
        <p className="mt-1 text-sm text-ink/60">
          <T k="ui.settingsBrandingSettings.shownToYourClientsOn" />
        </p>
      </div>
      <Input label={t('ui.settingsBrandingSettings.brandName')} value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder={organization.name} maxLength={60} />
      <Input label={t('ui.settingsBrandingSettings.logoUrlHttps')} value={logo} onChange={(e) => setLogo(e.target.value)} placeholder="https://youragency.com/logo.png" />
      <label className="flex items-center gap-3 text-sm text-ink">
        <span className="w-28"><T k="ui.settingsBrandingSettings.brandColor" /></span>
        <input type="color" value={color} onChange={(e) => setColor(e.target.value)} aria-label={t('ui.settingsBrandingSettings.brandColor')} className="h-9 w-14 cursor-pointer rounded border border-line bg-transparent" />
        <code className="text-xs text-ink/60">{color.toUpperCase()}</code>
      </label>
      <label className="flex items-center gap-2 text-sm text-ink">
        <input type="checkbox" checked={hidePoweredBy} onChange={(e) => setHidePoweredBy(e.target.checked)} />
        <T k="ui.settingsBrandingSettings.hideQuotPoweredByVoxera" />
      </label>

      <div className="rounded-xl border border-dashed border-line p-4" aria-label={t('compose.preview')}>
        <p className="mb-3 text-[11px] font-semibold uppercase tracking-wider text-ink/40"><T k="compose.preview" /></p>
        <BrandedHeader branding={preview} />
        <div className="mt-3 h-2 w-24 rounded-full" style={{ backgroundColor: brandAccent(preview) }} />
        <PoweredBy branding={preview} />
      </div>

      {error ? <p className="text-sm text-rose-600">{error}</p> : null}
      <div className="flex justify-end">
        <Button type="submit" size="sm" isLoading={saving}>
          <T k="ui.youtubeCustomization.saveBranding" />
        </Button>
      </div>
    </form>
  );
}
