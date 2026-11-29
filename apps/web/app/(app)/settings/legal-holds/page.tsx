'use client';

import { T } from '@/components/i18n/t';
import { useI18n } from '@/lib/i18n/provider';
import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { Button, Input, Badge } from '@voxera/ui';
import { governanceApi } from '@/lib/api/governance';
import { LegalHold } from '@voxera/types';
import { confirmAction, notify } from '@/lib/feedback/notify';
import { fmt } from '../../../../lib/i18n/format';

export default function LegalHoldsPage() {
  const { t } = useI18n();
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
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white mt-2"><T k="ui.settingsLegalHolds.legalHoldsPreservation" /></h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            <T k="ui.settingsLegalHolds.createLegalPreservationHoldsThat" />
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
            <h2 className="text-base font-semibold text-slate-900 dark:text-white"><T k="ui.settingsLegalHolds.createNewPreservationHold" /></h2>
            <button onClick={() => setShowModal(false)} className="text-xs text-slate-400 hover:text-slate-600"><T k="feedback.cancel" /></button>
          </div>
          <form onSubmit={handleCreate} className="space-y-4">
            <Input
              label={t('ui.settingsLegalHolds.holdNameMatterIdentifier')}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t('ui.settingsLegalHolds.eGSecInquiry2026')}
              fullWidth
            />
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                <T k="ui.settingsLegalHolds.descriptionPurpose" />
              </label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={t('ui.settingsLegalHolds.preserveAllCustomerCommunicationsAnd')}
                rows={2}
                className="w-full text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 p-2.5 text-slate-900 dark:text-white"
              />
            </div>
            <Input
              label={t('ui.settingsLegalHolds.preservedResourceTypesCommaSeparated')}
              value={dataTypesStr}
              onChange={(e) => setDataTypesStr(e.target.value)}
              placeholder={t('ui.settingsLegalHolds.publicationsConversationsMediaAuditLogs')}
              fullWidth
            />
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" type="button" onClick={() => setShowModal(false)}><T k="feedback.cancel" /></Button>
              <Button variant="primary" type="submit" isLoading={loading}><T k="ui.settingsLegalHolds.activateHold" /></Button>
            </div>
          </form>
        </div>
      )}

      {/* Legal Holds Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800 text-slate-500">
            <tr>
              <th className="p-4 font-medium"><T k="ui.settingsLegalHolds.matterHoldName" /></th>
              <th className="p-4 font-medium"><T k="int.status" /></th>
              <th className="p-4 font-medium"><T k="ui.settingsLegalHolds.scope" /></th>
              <th className="p-4 font-medium"><T k="ui.settingsEnterpriseScim.created" /></th>
              <th className="p-4 font-medium text-right"><T k="cmd.actions" /></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
            {holds.length === 0 ? (
              <tr>
                <td colSpan={5} className="p-8 text-center text-slate-500">
                  <T k="ui.settingsLegalHolds.noActiveLegalHoldsFound" />
                </td>
              </tr>
            ) : (
              holds.map((h) => (
                <tr key={h._id}>
                  <td className="p-4">
                    <div className="font-semibold text-slate-900 dark:text-white">{h.name}</div>
                    {h.description && <div className="text-xs text-slate-500 mt-0.5"><T k={h.description} /></div>}
                  </td>
                  <td className="p-4">
                    <Badge variant={h.status === 'active' ? 'warning' : 'outline'}>
                      {h.status.toUpperCase()}
                    </Badge>
                  </td>
                  <td className="p-4 text-xs font-mono text-slate-600 dark:text-slate-400">
                    {h.scope?.dataTypes?.join(', ') || 'All Data'}
                  </td>
                  <td className="p-4 text-xs text-slate-500">{fmt.date(h.createdAt)}</td>
                  <td className="p-4 text-right">
                    {h.status === 'active' ? (
                      <Button size="sm" variant="ghost" onClick={() => handleRelease(h._id)}>
                        <T k="ui.settingsLegalHolds.releaseHold" />
                      </Button>
                    ) : (
                      <span className="text-xs text-slate-400"><T k="ui.settingsLegalHolds.released" />{' '}{h.releasedAt ? fmt.date(h.releasedAt) : ''}</span>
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
