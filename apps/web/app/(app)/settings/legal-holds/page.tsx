'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { Button, Input, Badge } from '@voxera/ui';
import { governanceApi } from '@/lib/api/governance';
import { LegalHold } from '@voxera/types';
import { confirmAction, notify } from '@/lib/feedback/notify';

export default function LegalHoldsPage() {
  const [holds, setHolds] = useState<LegalHold[]>([]);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [dataTypesStr, setDataTypesStr] = useState('publications, conversations, media');
  const [showModal, setShowModal] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadHolds();
  }, []);

  const loadHolds = async () => {
    try {
      const res = await governanceApi.listHolds();
      if (res) setHolds(res);
    } catch {
      // Handled
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name) return;

    setLoading(true);
    try {
      const dataTypes = dataTypesStr.split(',').map((s) => s.trim()).filter((s) => s.length > 0);
      await governanceApi.createHold({
        name,
        description,
        scope: { dataTypes },
      });
      setName('');
      setDescription('');
      setShowModal(false);
      await loadHolds();
    } catch (err: any) {
      notify.error(err.message || 'Failed to create legal hold');
    } finally {
      setLoading(false);
    }
  };

  const handleRelease = async (holdId: string) => {
    if (!(await confirmAction('Releasing this legal hold will re-enable automatic data retention purges for scoped resources. Are you sure?'))) {
      return;
    }

    try {
      await governanceApi.releaseHold(holdId);
      await loadHolds();
    } catch (err: any) {
      notify.error(err.message || 'Failed to release legal hold');
    }
  };

  return (
    <div className="max-w-4xl mx-auto p-8 space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-3">
            <Link href="/settings/compliance" className="text-sm text-slate-500 hover:text-slate-700 dark:hover:text-slate-300">
              &larr; Compliance Center
            </Link>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white mt-2">Legal Holds & Preservation</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Create legal preservation holds that strictly override automatic data retention purges during litigation or regulatory inquiries.
          </p>
        </div>
        <Button variant="primary" onClick={() => setShowModal(true)}>
          + Create Legal Hold
        </Button>
      </div>

      {/* Create Modal/Form Box */}
      {showModal && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <div className="flex justify-between items-center">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">Create New Preservation Hold</h2>
            <button onClick={() => setShowModal(false)} className="text-xs text-slate-400 hover:text-slate-600">Cancel</button>
          </div>
          <form onSubmit={handleCreate} className="space-y-4">
            <Input
              label="Hold Name / Matter Identifier"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. SEC Inquiry 2026-Q3 / Matter #8821"
              fullWidth
            />
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                Description & Purpose
              </label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Preserve all customer communications and media assets during review period."
                rows={2}
                className="w-full text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 p-2.5 text-slate-900 dark:text-white"
              />
            </div>
            <Input
              label="Preserved Resource Types (Comma-separated)"
              value={dataTypesStr}
              onChange={(e) => setDataTypesStr(e.target.value)}
              placeholder="publications, conversations, media, audit_logs"
              fullWidth
            />
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" type="button" onClick={() => setShowModal(false)}>Cancel</Button>
              <Button variant="primary" type="submit" isLoading={loading}>Activate Hold</Button>
            </div>
          </form>
        </div>
      )}

      {/* Legal Holds Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800 text-slate-500">
            <tr>
              <th className="p-4 font-medium">Matter / Hold Name</th>
              <th className="p-4 font-medium">Status</th>
              <th className="p-4 font-medium">Scope</th>
              <th className="p-4 font-medium">Created</th>
              <th className="p-4 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
            {holds.length === 0 ? (
              <tr>
                <td colSpan={5} className="p-8 text-center text-slate-500">
                  No active legal holds found.
                </td>
              </tr>
            ) : (
              holds.map((h) => (
                <tr key={h._id}>
                  <td className="p-4">
                    <div className="font-semibold text-slate-900 dark:text-white">{h.name}</div>
                    {h.description && <div className="text-xs text-slate-500 mt-0.5">{h.description}</div>}
                  </td>
                  <td className="p-4">
                    <Badge variant={h.status === 'active' ? 'warning' : 'outline'}>
                      {h.status.toUpperCase()}
                    </Badge>
                  </td>
                  <td className="p-4 text-xs font-mono text-slate-600 dark:text-slate-400">
                    {h.scope?.dataTypes?.join(', ') || 'All Data'}
                  </td>
                  <td className="p-4 text-xs text-slate-500">{new Date(h.createdAt).toLocaleDateString()}</td>
                  <td className="p-4 text-right">
                    {h.status === 'active' ? (
                      <Button size="sm" variant="ghost" onClick={() => handleRelease(h._id)}>
                        Release Hold
                      </Button>
                    ) : (
                      <span className="text-xs text-slate-400">Released {h.releasedAt ? new Date(h.releasedAt).toLocaleDateString() : ''}</span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
