'use client';

import { T } from '@/components/i18n/t';
import { useI18n } from '@/lib/i18n/provider';
import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { Button, Input } from '@voxera/ui';
import { securityPolicyApi } from '@/lib/api/security-policies';
import { notify } from '@/lib/feedback/notify';

export default function SecurityPoliciesPage() {
  const { t } = useI18n();
  const [ipListStr, setIpListStr] = useState('');
  const [sessionMaxAgeHours, setSessionMaxAgeHours] = useState(168);
  const [idleSessionTimeoutMinutes, setIdleSessionTimeoutMinutes] = useState(120);
  const [requireMfa, setRequireMfa] = useState(false);
  const [restrictApiKeyCreation, setRestrictApiKeyCreation] = useState(false);
  const [restrictExternalIntegrations, setRestrictExternalIntegrations] = useState(false);
  const [loading, setLoading] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);

  useEffect(() => {
    async function loadPolicy() {
      try {
        const p = await securityPolicyApi.getPolicy();
        if (p) {
          setIpListStr(p.ipAllowlist?.join('\n') || '');
          setSessionMaxAgeHours(p.sessionMaxAgeHours || 168);
          setIdleSessionTimeoutMinutes(p.idleSessionTimeoutMinutes || 120);
          setRequireMfa(p.requireMfa || false);
          setRestrictApiKeyCreation(p.restrictApiKeyCreation || false);
          setRestrictExternalIntegrations(p.restrictExternalIntegrations || false);
        }
      } catch {
        // Handled
      }
    }
    loadPolicy();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setSavedSuccess(false);

    try {
      const ipAllowlist = ipListStr
        .split('\n')
        .map((s) => s.trim())
        .filter((s) => s.length > 0);

      await securityPolicyApi.updatePolicy({
        ipAllowlist,
        sessionMaxAgeHours,
        idleSessionTimeoutMinutes,
        requireMfa,
        restrictApiKeyCreation,
        restrictExternalIntegrations,
      });

      setSavedSuccess(true);
    } catch (err: any) {
      notify.error(err.message || 'Failed to update security policies');
    } finally {
      setLoading(false);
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
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white mt-2"><T k="ui.settingsEnterprise.organizationSecurityPolicies" /></h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          <T k="ui.settingsSecurityPolicies.enforceIpCidrAccessBoundaries" />
        </p>
      </div>

      {savedSuccess && (
        <div className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 p-4 rounded-xl text-sm text-emerald-800 dark:text-emerald-300">
          <T k="ui.settingsSecurityPolicies.securityPoliciesUpdatedSuccessfullyNon" />
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-6">
        {/* IP Allowlist */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white"><T k="ui.settingsSecurityPolicies.ipAddressAllowlistCidr" /></h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              <T k="ui.settingsSecurityPolicies.specifyAllowedIpv4OrIpv6" />
            </p>
          </div>
          <textarea
            value={ipListStr}
            onChange={(e) => setIpListStr(e.target.value)}
            placeholder="192.168.1.0/24&#10;10.0.0.1&#10;203.0.113.50"
            rows={4}
            className="w-full font-mono text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 p-3 text-slate-900 dark:text-white"
          />
        </div>

        {/* Session Limits */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white"><T k="ui.settingsSecurityPolicies.enterpriseSessionLifetime" /></h2>
          <div className="grid grid-cols-2 gap-4">
            <Input
              label={t('ui.settingsSecurityPolicies.maximumSessionLifetimeHours')}
              type="number"
              value={sessionMaxAgeHours}
              onChange={(e) => setSessionMaxAgeHours(parseInt(e.target.value) || 168)}
              fullWidth
            />
            <Input
              label={t('ui.settingsSecurityPolicies.idleSessionTimeoutMinutes')}
              type="number"
              value={idleSessionTimeoutMinutes}
              onChange={(e) => setIdleSessionTimeoutMinutes(parseInt(e.target.value) || 120)}
              fullWidth
            />
          </div>
        </div>

        {/* Security Controls */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white"><T k="ui.settingsSecurityPolicies.governanceRestrictions" /></h2>

          <div className="space-y-4 pt-2">
            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={requireMfa}
                onChange={(e) => setRequireMfa(e.target.checked)}
                className="mt-1 rounded text-indigo-600 focus:ring-indigo-500"
              />
              <div>
                <div className="font-semibold text-slate-900 dark:text-white text-sm">
                  <T k="ui.settingsSecurityPolicies.requireMultiFactorAuthenticationMfa" />
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  <T k="ui.settingsSecurityPolicies.enforcesTotp2FactorAuthentication" />
                </div>
              </div>
            </label>

            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={restrictApiKeyCreation}
                onChange={(e) => setRestrictApiKeyCreation(e.target.checked)}
                className="mt-1 rounded text-indigo-600 focus:ring-indigo-500"
              />
              <div>
                <div className="font-semibold text-slate-900 dark:text-white text-sm">
                  <T k="ui.settingsSecurityPolicies.restrictApiKeyCreation" />
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  <T k="ui.settingsSecurityPolicies.onlyOrganizationOwnersMayGenerate" />
                </div>
              </div>
            </label>

            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={restrictExternalIntegrations}
                onChange={(e) => setRestrictExternalIntegrations(e.target.checked)}
                className="mt-1 rounded text-indigo-600 focus:ring-indigo-500"
              />
              <div>
                <div className="font-semibold text-slate-900 dark:text-white text-sm">
                  <T k="ui.settingsSecurityPolicies.restrictThirdPartyMarketplaceIntegration" />
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  <T k="ui.settingsSecurityPolicies.blocksConnectingUnapprovedExternalWebhoo" />
                </div>
              </div>
            </label>
          </div>
        </div>

        <div className="flex justify-end">
          <Button variant="primary" type="submit" isLoading={loading}>
            <T k="ui.settingsSecurityPolicies.saveSecurityPolicies" />
          </Button>
        </div>
      </form>
    </div>
  );
}
