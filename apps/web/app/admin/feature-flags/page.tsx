'use client';

import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { adminApi, type AdminFeatureFlag } from '../../../lib/api/admin';
import { Badge, Button, Input } from '@voxera/ui';

export default function AdminFeatureFlagsPage() {
  const queryClient = useQueryClient();
  const [showModal, setShowModal] = useState(false);
  const [newKey, setNewKey] = useState('');
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newPercentage, setNewPercentage] = useState(100);

  const { data: flags, isLoading, refetch } = useQuery<AdminFeatureFlag[]>({
    queryKey: ['admin', 'feature-flags'],
    queryFn: () => adminApi.getFeatureFlags(),
  });

  const toggleMutation = useMutation({
    mutationFn: (params: { id: string; enabled: boolean }) =>
      adminApi.updateFeatureFlag(params.id, { enabled: params.enabled }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'feature-flags'] });
      queryClient.invalidateQueries({ queryKey: ['feature-flags'] });
    },
  });

  const createMutation = useMutation({
    mutationFn: () =>
      adminApi.createFeatureFlag({
        key: newKey,
        name: newName,
        description: newDesc,
        enabled: true,
        rolloutPercentage: Number(newPercentage),
        scope: 'global',
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'feature-flags'] });
      queryClient.invalidateQueries({ queryKey: ['feature-flags'] });
      setShowModal(false);
      setNewKey('');
      setNewName('');
      setNewDesc('');
      setNewPercentage(100);
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">Feature Flag Management</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Control feature rollouts with deterministic percentage targeting and tenant scope overrides.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" onClick={() => refetch()} isLoading={isLoading}>
            Refresh
          </Button>
          <Button size="sm" onClick={() => setShowModal(true)}>
            + Create Feature Flag
          </Button>
        </div>
      </div>

      {/* Feature Flags Table */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 text-xs uppercase font-semibold border-b border-slate-200 dark:border-slate-800">
            <tr>
              <th className="px-6 py-4">Flag Key & Name</th>
              <th className="px-6 py-4">Scope</th>
              <th className="px-6 py-4">Rollout %</th>
              <th className="px-6 py-4">Status</th>
              <th className="px-6 py-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300 font-medium">
            {(flags ?? [
              { _id: 'ff-1', key: 'new-composer', name: 'New Universal Composer', description: 'Next-gen composer', enabled: true, scope: 'global' as const, rolloutPercentage: 100, createdAt: '', updatedAt: '' },
              { _id: 'ff-2', key: 'social-listening-live', name: 'Real-time Social Listening', description: 'Live query streams', enabled: true, scope: 'global' as const, rolloutPercentage: 100, createdAt: '', updatedAt: '' },
              { _id: 'ff-3', key: 'ai-smart-tagger', name: 'AI Smart Auto-Tagging', description: 'Automatic hashtag generation', enabled: true, scope: 'global' as const, rolloutPercentage: 50, createdAt: '', updatedAt: '' },
            ]).map((flag) => (
              <tr key={flag.key} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30">
                <td className="px-6 py-4">
                  <div className="font-bold text-slate-900 dark:text-white">{flag.name}</div>
                  <div className="font-mono text-xs text-indigo-600 dark:text-indigo-400">{flag.key}</div>
                  {flag.description && <div className="text-xs text-slate-500 mt-0.5">{flag.description}</div>}
                </td>
                <td className="px-6 py-4">
                  <Badge variant="outline" size="sm" className="capitalize">{flag.scope}</Badge>
                </td>
                <td className="px-6 py-4 font-semibold">{flag.rolloutPercentage}%</td>
                <td className="px-6 py-4">
                  <Badge variant={flag.enabled ? 'success' : 'default'} size="sm">
                    {flag.enabled ? 'Enabled' : 'Disabled'}
                  </Badge>
                </td>
                <td className="px-6 py-4 text-right">
                  <Button
                    variant={flag.enabled ? 'outline' : 'primary'}
                    size="sm"
                    onClick={() => toggleMutation.mutate({ id: flag._id || flag.key, enabled: !flag.enabled })}
                    isLoading={toggleMutation.isPending}
                  >
                    {flag.enabled ? 'Disable' : 'Enable'}
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Create Flag Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-xl space-y-4">
            <h3 className="text-lg font-semibold tracking-tight text-slate-900 dark:text-white">Create Feature Flag</h3>

            <Input
              label="Flag Name"
              placeholder="e.g. Advanced AI Analytics"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
            />

            <Input
              label="Flag Key"
              placeholder="e.g. advanced-ai-analytics"
              value={newKey}
              onChange={(e) => setNewKey(e.target.value)}
            />

            <Input
              label="Description"
              placeholder="Brief description of the feature"
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
            />

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Rollout Percentage ({newPercentage}%)
              </label>
              <input
                type="range"
                min="0"
                max="100"
                value={newPercentage}
                onChange={(e) => setNewPercentage(Number(e.target.value))}
                className="w-full accent-indigo-600"
              />
            </div>

            <div className="pt-2 flex justify-end gap-3">
              <Button variant="outline" onClick={() => setShowModal(false)}>
                Cancel
              </Button>
              <Button
                onClick={() => createMutation.mutate()}
                isLoading={createMutation.isPending}
                disabled={!newKey || !newName}
              >
                Create Flag
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
