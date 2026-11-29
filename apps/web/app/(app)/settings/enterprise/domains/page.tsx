'use client';

import { T } from '@/components/i18n/t';
import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { Button, Input, Badge } from '@voxera/ui';
import { enterpriseApi } from '@/lib/api/enterprise';
import { EnterpriseDomain } from '@voxera/types';
import { confirmAction, notify } from '@/lib/feedback/notify';

export default function EnterpriseDomainsPage() {
  const [domains, setDomains] = useState<EnterpriseDomain[]>([]);
  const [newDomain, setNewDomain] = useState('');
  const [createdChallenge, setCreatedChallenge] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadDomains();
  }, []);

  const loadDomains = async () => {
    try {
      const res = await enterpriseApi.listDomains();
      if (res) setDomains(res);
    } catch {
      // Handled
    }
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDomain) return;

    setLoading(true);
    try {
      const res = await enterpriseApi.addDomain(newDomain);
      setCreatedChallenge(res);
      setNewDomain('');
      await loadDomains();
    } catch (err: any) {
      notify.error(err.message || 'Failed to add domain');
    } finally {
      setLoading(false);
    }
  };

  const handleVerify = async (domainId: string) => {
    try {
      await enterpriseApi.verifyDomain(domainId);
      await loadDomains();
    } catch (err: any) {
      notify.error(err.message || 'Verification failed. Please ensure the DNS TXT record is propagated.');
    }
  };

  const handleDelete = async (domainId: string) => {
    if (!(await confirmAction('Are you sure you want to delete this domain?'))) return;
    try {
      await enterpriseApi.deleteDomain(domainId);
      await loadDomains();
    } catch (err: any) {
      notify.error(err.message || 'Failed to delete domain');
    }
  };

  return (
    <div className="max-w-4xl mx-auto p-8 space-y-8">
      <div>
        <div className="flex items-center gap-3">
          <Link href="/settings/enterprise" className="text-sm text-slate-500 hover:text-slate-700 dark:hover:text-slate-300">
            &larr; Enterprise Hub
          </Link>
        </div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white mt-2"><T k="ui.settingsEnterpriseDomains.verifiedEnterpriseDomains" /></h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          <T k="ui.settingsEnterpriseDomains.verifyCorporateEmailDomainsVia" />
        </p>
      </div>

      {/* Add Domain Form */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
        <h2 className="text-base font-semibold text-slate-900 dark:text-white mb-4"><T k="ui.settingsEnterpriseDomains.claimNewDomain" /></h2>
        <form onSubmit={handleAdd} className="flex gap-3">
          <div className="flex-1">
            <Input
              value={newDomain}
              onChange={(e) => setNewDomain(e.target.value)}
              placeholder="acme-corp.com"
              fullWidth
            />
          </div>
          <Button variant="primary" type="submit" isLoading={loading}>
            <T k="ui.settingsEnterpriseDomains.addDomain" />
          </Button>
        </form>
      </div>

      {/* DNS TXT Challenge Modal/Box */}
      {createdChallenge && (
        <div className="bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 p-6 rounded-xl space-y-3">
          <div className="flex justify-between items-center">
            <h3 className="font-semibold text-indigo-900 dark:text-indigo-200 text-sm">
              <T k="ui.settingsEnterpriseDomains.dnsVerificationRequiredFor" />{' '}{createdChallenge.domain?.domain}
            </h3>
            <button
              onClick={() => setCreatedChallenge(null)}
              className="text-xs text-indigo-500 hover:text-indigo-700"
            >
              <T k="feedback.dismiss" />
            </button>
          </div>
          <p className="text-xs text-indigo-700 dark:text-indigo-300">
            <T k="ui.settingsEnterpriseDomains.addTheFollowingTxtRecord" />
          </p>
          <div className="bg-white dark:bg-slate-950 p-3 rounded-lg border border-indigo-100 dark:border-indigo-900 text-xs font-mono space-y-1">
            <div><span className="text-slate-400"><T k="ui.settingsEnterpriseDomains.recordType" /></span>{' '}<T k="ui.settingsEnterpriseDomains.txt" /></div>
            <div><span className="text-slate-400"><T k="ui.settingsEnterpriseDomains.hostName" /></span> {createdChallenge.dnsRecord?.name}</div>
            <div className="break-all"><span className="text-slate-400"><T k="ui.settingsEnterpriseDomains.valueTarget" /></span> {createdChallenge.dnsRecord?.value}</div>
          </div>
        </div>
      )}

      {/* Domains Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800 text-slate-500">
            <tr>
              <th className="p-4 font-medium"><T k="ui.settingsEnterpriseDomains.domain" /></th>
              <th className="p-4 font-medium"><T k="int.status" /></th>
              <th className="p-4 font-medium"><T k="ui.settingsEnterpriseDomains.method" /></th>
              <th className="p-4 font-medium text-right"><T k="cmd.actions" /></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
            {domains.length === 0 ? (
              <tr>
                <td colSpan={4} className="p-8 text-center text-slate-500">
                  <T k="ui.settingsEnterpriseDomains.noVerifiedEnterpriseDomainsYet" />
                </td>
              </tr>
            ) : (
              domains.map((d) => (
                <tr key={d._id}>
                  <td className="p-4 font-semibold text-slate-900 dark:text-white">{d.domain}</td>
                  <td className="p-4">
                    <Badge variant={d.status === 'verified' ? 'success' : 'warning'}>
                      {d.status.toUpperCase()}
                    </Badge>
                  </td>
                  <td className="p-4 text-xs font-mono text-slate-500 uppercase">{d.verificationMethod}</td>
                  <td className="p-4 text-right space-x-2">
                    {d.status !== 'verified' && (
                      <Button size="sm" variant="outline" onClick={() => handleVerify(d._id)}>
                        <T k="ui.settingsEnterpriseDomains.verifyDns" />
                      </Button>
                    )}
                    <Button size="sm" variant="ghost" onClick={() => handleDelete(d._id)}>
                      <T k="common.remove" />
                    </Button>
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
