'use client';

import { T } from '@/components/i18n/t';
import { useI18n } from '@/lib/i18n/provider';
import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { Button, Input, Badge } from '@voxera/ui';
import { enterpriseApi } from '@/lib/api/enterprise';
import { ScimProvisioningToken } from '@voxera/types';
import { confirmAction, notify } from '@/lib/feedback/notify';
import { fmt } from '../../../../../lib/i18n/format';

export default function ScimManagementPage() {
  const { t: i18nT } = useI18n();
  const [tokens, setTokens] = useState<ScimProvisioningToken[]>([]);
  const [tokenName, setTokenName] = useState('');
  const [newlyCreated, setNewlyCreated] = useState<any>(null);
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadTokens();
  }, []);

  const loadTokens = async () => {
    try {
      const res = await enterpriseApi.listScimTokens();
      if (res) setTokens(res);
    } catch {
      // Handled
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tokenName) return;

    setLoading(true);
    try {
      const res = await enterpriseApi.createScimToken(tokenName, 365);
      setNewlyCreated(res);
      setTokenName('');
      await loadTokens();
    } catch (err: any) {
      notify.error(err.message || 'Failed to create SCIM token');
    } finally {
      setLoading(false);
    }
  };

  const handleRevoke = async (tokenId: string) => {
    if (!(await confirmAction('Are you sure you want to revoke this SCIM token? Active provisioning from your IdP will cease.'))) return;
    try {
      await enterpriseApi.revokeScimToken(tokenId);
      await loadTokens();
    } catch (err: any) {
      notify.error(err.message || 'Failed to revoke token');
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 3000);
  };

  return (
    <div className="max-w-4xl mx-auto p-8 space-y-8">
      <div>
        <div className="flex items-center gap-3">
          <Link href="/settings/enterprise" className="text-sm text-slate-500 hover:text-slate-700 dark:hover:text-slate-300">
            &larr; Enterprise Hub
          </Link>
        </div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white mt-2"><T k="ui.settingsEnterprise.scim20UserProvisioning" /></h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          <T k="ui.settingsEnterpriseScim.automateUserOnboardingProfileUpdates" />
        </p>
      </div>

      {/* Copy-Once Token Alert Modal/Box */}
      {newlyCreated && (
        <div className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-700 p-6 rounded-xl space-y-4">
          <div className="flex justify-between items-center">
            <h3 className="font-bold text-emerald-900 dark:text-emerald-200 text-sm">
              <T k="ui.settingsEnterpriseScim.saveYourScimBearerToken" />
            </h3>
            <button
              onClick={() => setNewlyCreated(null)}
              className="text-xs text-emerald-600 hover:text-emerald-800"
            >
              <T k="ui.settingsEnterpriseScim.done" />
            </button>
          </div>
          <p className="text-xs text-emerald-800 dark:text-emerald-300">
            <T k="ui.settingsEnterpriseScim.copyThisBearerTokenNow" />
          </p>

          <div className="space-y-2">
            <div>
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300"><T k="ui.settingsEnterpriseScim.scim20BaseUrl" /></span>
              <div className="font-mono text-xs p-2 bg-white dark:bg-slate-950 border border-emerald-200 rounded">
                {newlyCreated.scimBaseUrl}
              </div>
            </div>
            <div>
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300"><T k="ui.settingsEnterpriseScim.bearerToken" /></span>
              <div className="flex gap-2">
                <input
                  readOnly
                  value={newlyCreated.token}
                  className="flex-1 font-mono text-xs p-2 bg-white dark:bg-slate-950 border border-emerald-200 rounded select-all"
                />
                <Button size="sm" variant="primary" onClick={() => copyToClipboard(newlyCreated.token)}>
                  {copied ? 'Copied!' : 'Copy'}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Generate Token Form */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
        <h2 className="text-base font-semibold text-slate-900 dark:text-white mb-4"><T k="ui.settingsEnterpriseScim.generateScimBearerToken" /></h2>
        <form onSubmit={handleCreate} className="flex gap-3">
          <div className="flex-1">
            <Input
              value={tokenName}
              onChange={(e) => setTokenName(e.target.value)}
              placeholder={i18nT('ui.settingsEnterpriseScim.eGOktaProductionScim')}
              fullWidth
            />
          </div>
          <Button variant="primary" type="submit" isLoading={loading}>
            <T k="ui.settingsEnterpriseScim.generateToken" />
          </Button>
        </form>
      </div>

      {/* Token List */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800 text-slate-500">
            <tr>
              <th className="p-4 font-medium"><T k="ui.settingsEnterpriseScim.tokenName" /></th>
              <th className="p-4 font-medium"><T k="int.status" /></th>
              <th className="p-4 font-medium"><T k="ui.settingsEnterpriseScim.created" /></th>
              <th className="p-4 font-medium text-right"><T k="cmd.actions" /></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
            {tokens.length === 0 ? (
              <tr>
                <td colSpan={4} className="p-8 text-center text-slate-500">
                  <T k="ui.settingsEnterpriseScim.noScimProvisioningTokensGenerated" />
                </td>
              </tr>
            ) : (
              tokens.map((t) => (
                <tr key={t._id}>
                  <td className="p-4 font-semibold text-slate-900 dark:text-white">{t.name}</td>
                  <td className="p-4">
                    <Badge variant={t.status === 'active' ? 'success' : 'error'}>
                      {t.status.toUpperCase()}
                    </Badge>
                  </td>
                  <td className="p-4 text-xs text-slate-500">
                    {fmt.date(t.createdAt)}
                  </td>
                  <td className="p-4 text-right">
                    {t.status === 'active' && (
                      <Button size="sm" variant="ghost" onClick={() => handleRevoke(t._id)}>
                        <T k="ui.settingsDeveloper.revoke" />
                      </Button>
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
