'use client';

import * as React from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useWorkspace, useUpdateWorkspace, useDeleteWorkspace } from '../../../../../lib/query/hooks/use-workspaces';
import { DangerZone } from '../../../../../components/settings/danger-zone';
import { Input, Textarea, Select, Button, Spinner } from '@voxera/ui';

export default function WorkspaceSettingsPage() {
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

  React.useEffect(() => {
    if (workspace) {
      setName(workspace.name || '');
      setDescription(workspace.description || '');
      setColor(workspace.color || '#6366f1');
      setTimezone(workspace.settings?.timezone || 'UTC');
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
        <h2 className="text-base font-bold text-slate-900 dark:text-white">Workspace Not Found</h2>
        <Button variant="outline" size="sm" className="mt-4" onClick={() => router.push('/app/workspaces')}>
          Return to Workspaces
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
      router.push('/app/workspaces');
    } catch (err: any) {
      alert(err.message || 'Failed to delete workspace');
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
          <Button variant="ghost" size="sm" onClick={() => router.push(`/app/workspaces/${workspaceId}`)}>
            ← Back
          </Button>
          <h1 className="text-xl font-black tracking-tight text-slate-900 dark:text-white">
            Workspace Settings: {workspace.name}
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
          General Workspace Settings
        </h3>

        <Input
          label="Workspace Name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />

        <Textarea
          label="Description"
          rows={2}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />

        {/* Color Picker */}
        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
            Brand Accent Color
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
          label="Default Timezone"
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
            Save Changes
          </Button>
        </div>
      </form>

      <DangerZone
        title="Delete Workspace"
        description={`Permanently delete "${workspace.name}" and all configured workspace links.`}
        actionLabel="Delete Workspace"
        confirmTextRequired={workspace.name}
        onConfirm={handleDelete}
        isLoading={deleteMutation.isPending}
      />
    </div>
  );
}
