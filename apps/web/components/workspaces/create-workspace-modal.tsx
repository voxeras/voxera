'use client';

import { T } from '@/components/i18n/t';
import { useI18n } from '@/lib/i18n/provider';
import * as React from 'react';
import { Dialog, Input, Textarea, Select, Button } from '@voxera/ui';
import { useCreateWorkspace } from '../../lib/query/hooks/use-workspaces';

export interface CreateWorkspaceModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (workspace: any) => void;
}

export function CreateWorkspaceModal({
  isOpen,
  onClose,
  onSuccess,
}: CreateWorkspaceModalProps) {
  const { t } = useI18n();
  const [name, setName] = React.useState('');
  const [slug, setSlug] = React.useState('');
  const [description, setDescription] = React.useState('');
  const [color, setColor] = React.useState('#6366f1');
  const [timezone, setTimezone] = React.useState('UTC');
  const [error, setError] = React.useState<string | null>(null);

  const createMutation = useCreateWorkspace();

  const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setName(val);
    setSlug(val.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Workspace name is required');
      return;
    }

    setError(null);
    try {
      const ws = await createMutation.mutateAsync({
        name: name.trim(),
        slug: slug.trim() || undefined,
        description: description.trim() || undefined,
        color,
        timezone,
      });
      onSuccess?.(ws);
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to create workspace');
    }
  };

  const colorPresets = [
    '#6366f1', // Indigo
    '#8b5cf6', // Violet
    '#0ea5e9', // Sky
    '#10b981', // Emerald
    '#f59e0b', // Amber
    '#ef4444', // Red
    '#ec4899', // Pink
    '#64748b', // Slate
  ];

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      title={t('ui.createWorkspaceModal.createNewWorkspace')}
      description="Workspaces are isolated environments for campaigns, social accounts, and publishing calendars."
      maxWidth="md"
    >
      <form onSubmit={handleSubmit} className="space-y-4 pt-2">
        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300">
            {error}
          </div>
        )}

        <Input
          label={t('ui.workspacesWorkspaceIdSettings.workspaceName')}
          placeholder={t('ui.createWorkspaceModal.eGUsMarketingTeam')}
          value={name}
          onChange={handleNameChange}
          required
        />

        <Input
          label={t('ui.createWorkspaceModal.workspaceSlugUrlIdentifier')}
          placeholder="us-marketing"
          value={slug}
          onChange={(e) => setSlug(e.target.value)}
        />

        <Textarea
          label={t('ui.analyticsCustomMetrics.descriptionOptional')}
          placeholder={t('ui.createWorkspaceModal.describeThePurposeOfThis')}
          rows={2}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />

        {/* Color Palette Selector */}
        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
            <T k="ui.createWorkspaceModal.brandColor" />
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
          label={t('ui.createWorkspaceModal.workspaceTimezone')}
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
            <T k="ui.createWorkspaceModal.createWorkspace" />
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
