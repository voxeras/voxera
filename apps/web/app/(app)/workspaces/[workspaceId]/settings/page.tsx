'use client';

import { T } from '@/components/i18n/t';
import { useI18n } from '@/lib/i18n/provider';
import * as React from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useWorkspace, useUpdateWorkspace, useDeleteWorkspace } from '../../../../../lib/query/hooks/use-workspaces';
import { DangerZone } from '../../../../../components/settings/danger-zone';
import { Input, Textarea, Select, Button, Spinner } from '@voxera/ui';
import { useTenantStore } from '../../../../../lib/tenant/tenant-store';
import { linksApi } from '../../../../../lib/api/links';
import { workspacesApi } from '../../../../../lib/api/workspaces';
import { notify } from '@/lib/feedback/notify';

export default function WorkspaceSettingsPage() {
  const { t } = useI18n();
  const params = useParams();
  const router = useRouter();
  const workspaceId = params.workspaceId as string;

  const { data: workspace, isLoading } = useWorkspace(workspaceId);
  const updateMutation = useUpdateWorkspace();
  const deleteMutation = useDeleteWorkspace();

  const [name, setName] = React.useState('');
  const [description, setDescription] = React.useState('');
  const [color, setColor] = React.useState('#6366f1');
  const [timezone, setTimezone] = React.useState('UTC');
  const [saved, setSaved] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const orgSlug = useTenantStore((state) => state.activeOrganization?.slug || '');
  const [bioLinks, setBioLinks] = React.useState<Array<{ title: string; code: string }>>([]);
  const [bioTitle, setBioTitle] = React.useState('');
  const [bioUrl, setBioUrl] = React.useState('');
  const [bioText, setBioText] = React.useState('');
  const [bioAvatarUrl, setBioAvatarUrl] = React.useState('');
  const [bioSocials, setBioSocials] = React.useState<Array<{ label: string; url: string }>>([]);
  const [socialLabel, setSocialLabel] = React.useState('');
  const [socialUrl, setSocialUrl] = React.useState('');
  const [bioNote, setBioNote] = React.useState<string | null>(null);
  const [bioBusy, setBioBusy] = React.useState(false);

  React.useEffect(() => {
    if (workspace) {
      setName(workspace.name || '');
      setDescription(workspace.description || '');
      setColor(workspace.color || '#6366f1');
      setTimezone(workspace.settings?.timezone || 'UTC');
      setBioLinks(workspace.settings?.bioLinks || []);
      setBioText(workspace.settings?.bioText || '');
      setBioAvatarUrl(workspace.settings?.bioAvatarUrl || '');
      setBioSocials(workspace.settings?.bioSocials || []);
    }
  }, [workspace]);

  if (isLoading) {
    return (
      <div className="flex h-96 items-center justify-center">
        <Spinner size="lg" color="primary" />
      </div>
    );
  }

  if (!workspace) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-lg font-semibold tracking-tight text-slate-900 dark:text-white"><T k="ui.workspacesWorkspaceId.workspaceNotFound" /></h2>
        <Button variant="outline" size="sm" className="mt-4" onClick={() => router.push('/workspaces')}>
          <T k="ui.workspacesWorkspaceId.returnToWorkspaces" />
        </Button>
      </div>
    );
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Workspace name is required');
      return;
    }

    setError(null);
    try {
      await updateMutation.mutateAsync({
        workspaceId,
        data: {
          name: name.trim(),
          description: description.trim() || undefined,
          color,
          timezone,
        },
      });
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch (err: any) {
      setError(err.message || 'Failed to update workspace');
    }
  };

  const handleDelete = async () => {
    try {
      await deleteMutation.mutateAsync(workspaceId);
      router.push('/workspaces');
    } catch (err: any) {
      notify.error(err.message || 'Failed to delete workspace');
    }
  };

  const colorPresets = [
    '#6366f1',
    '#8b5cf6',
    '#0ea5e9',
    '#10b981',
    '#f59e0b',
    '#ef4444',
    '#ec4899',
    '#64748b',
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => router.push(`/workspaces/${workspaceId}`)}>
            ← Back
          </Button>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
            <T k="ui.workspacesWorkspaceIdSettings.workspaceSettings" />{' '}{workspace.name}
          </h1>
        </div>
      </div>

      {saved && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300">
          ✓ Workspace settings saved successfully.
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300">
          {error}
        </div>
      )}

      <form onSubmit={handleSave} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
          <T k="ui.workspacesWorkspaceIdSettings.generalWorkspaceSettings" />
        </h3>

        <Input
          label={t('ui.workspacesWorkspaceIdSettings.workspaceName')}
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />

        <Textarea
          label={t('ui.pinterest.description')}
          rows={2}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />

        {/* Color Picker */}
        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
            <T k="ui.workspacesWorkspaceIdSettings.brandAccentColor" />
          </label>
          <div className="flex items-center gap-2">
            {colorPresets.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setColor(c)}
                className={`h-7 w-7 rounded-full transition ${
                  color === c ? 'scale-110 ring-2 ring-slate-900 ring-offset-2 dark:ring-white dark:ring-offset-slate-900' : 'opacity-80 hover:opacity-100'
                }`}
                style={{ backgroundColor: c }}
              />
            ))}
          </div>
        </div>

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

        <div className="flex justify-end pt-2">
          <Button variant="default" size="sm" type="submit" isLoading={updateMutation.isPending}>
            <T k="ui.organizationsOrganizationIdSettings.saveChanges" />
          </Button>
        </div>
      </form>

      <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white"><T k="ui.workspacesWorkspaceIdSettings.linkPage" /></h3>
        <Input label={t('ui.workspacesWorkspaceIdSettings.avatarUrl')} value={bioAvatarUrl} onChange={(event) => setBioAvatarUrl(event.target.value)} />
        <Textarea label={t('ui.workspacesWorkspaceIdSettings.bio')} value={bioText} onChange={(event) => setBioText(event.target.value)} />
        <Button
          type="button"
          size="sm"
          onClick={() => {
            setBioBusy(true);
            workspacesApi
              .update(workspaceId, { settings: { bioText, bioAvatarUrl, bioSocials, bioLinks } })
              .then(() => setBioNote('Bio page saved.'))
              .catch((err) => setBioNote(err.message || 'The bio page was not saved.'))
              .finally(() => setBioBusy(false));
          }}
        >
          <T k="ui.workspacesWorkspaceIdSettings.saveBio" />
        </Button>
        <ul className="space-y-2">
          {bioSocials.map((social, index) => (
            <li key={`${social.url}-${index}`} className="flex items-center justify-between text-sm">
              <span>
                <T k={social.label} /> · {social.url}
              </span>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => setBioSocials(bioSocials.filter((_, item) => item !== index))}
              >
                <T k="common.remove" />
              </Button>
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap items-end gap-2">
          <Input label={t('ui.workspacesWorkspaceIdSettings.profileLabel')} value={socialLabel} onChange={(event) => setSocialLabel(event.target.value)} />
          <Input label={t('ui.workspacesWorkspaceIdSettings.profileUrl')} value={socialUrl} onChange={(event) => setSocialUrl(event.target.value)} />
          <Button
            type="button"
            size="sm"
            onClick={() => {
              if (!socialLabel.trim() || !socialUrl.trim()) return;
              setBioSocials([...bioSocials, { label: socialLabel.trim(), url: socialUrl.trim() }]);
              setSocialLabel('');
              setSocialUrl('');
            }}
          >
            <T k="ui.workspacesWorkspaceIdSettings.addProfile" />
          </Button>
        </div>
        {orgSlug && workspace.slug ? (
          <p className="text-xs text-slate-500">
            <T k="ui.workspacesWorkspaceIdSettings.publicAddress" />{' '}{typeof window !== 'undefined' ? window.location.origin : ''}/bio/{orgSlug}/{workspace.slug}
          </p>
        ) : null}
        <ul className="space-y-2">
          {bioLinks.map((link, index) => (
            <li key={link.code} className="flex items-center justify-between gap-3 text-sm">
              <span className="text-slate-800 dark:text-slate-100"><T k={link.title} /></span>
              <div className="flex gap-1">
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={index === 0}
                  onClick={() => {
                    const next = [...bioLinks];
                    [next[index - 1], next[index]] = [next[index], next[index - 1]];
                    setBioLinks(next);
                  }}
                >
                  <T k="ui.workspacesWorkspaceIdSettings.up" />
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    const next = bioLinks.filter((item) => item.code !== link.code);
                    setBioBusy(true);
                    workspacesApi
                      .update(workspaceId, { settings: { bioLinks: next } })
                      .then(() => setBioLinks(next))
                      .catch((err) => setBioNote(err.message || 'The link stayed on the page.'))
                      .finally(() => setBioBusy(false));
                  }}
                >
                  <T k="common.remove" />
                </Button>
              </div>
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap items-end gap-2">
          <Input label={t('ui.advocacy.title')} value={bioTitle} onChange={(event) => setBioTitle(event.target.value)} />
          <Input label={t('ui.pinterest.link')} value={bioUrl} onChange={(event) => setBioUrl(event.target.value)} placeholder="https://" />
          <Button
            type="button"
            size="sm"
            isLoading={bioBusy}
            disabled={!bioTitle.trim() || !bioUrl.trim() || bioLinks.length >= 20}
            onClick={() => {
              setBioNote(null);
              setBioBusy(true);
              linksApi
                .create(bioUrl.trim())
                .then((created) => {
                  const next = [...bioLinks, { title: bioTitle.trim().slice(0, 80), code: created.code }];
                  return workspacesApi.update(workspaceId, { settings: { bioLinks: next } }).then(() => next);
                })
                .then((next) => {
                  setBioLinks(next);
                  setBioTitle('');
                  setBioUrl('');
                })
                .catch((err) => setBioNote(err.message || 'The link was not added.'))
                .finally(() => setBioBusy(false));
            }}
          >
            <T k="ui.workspacesWorkspaceIdSettings.addLink" />
          </Button>
        </div>
        {bioNote ? <p className="text-xs text-slate-500">{bioNote}</p> : null}
      </section>

      <DangerZone
        title={t('ui.workspacesWorkspaceId.deleteWorkspace')}
        description={`Permanently delete "${workspace.name}" and all configured workspace links.`}
        actionLabel="Delete Workspace"
        confirmTextRequired={workspace.name}
        onConfirm={handleDelete}
        isLoading={deleteMutation.isPending}
      />
    </div>
  );
}
