'use client';

import { T } from '@/components/i18n/t';
import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { Button, Badge } from '@voxera/ui';
import { securityPolicyApi } from '@/lib/api/security-policies';
import { notify } from '@/lib/feedback/notify';

export default function DataResidencyPage() {
  const [primaryRegion, setPrimaryRegion] = useState('us-east');
  const [residencyMode, setResidencyMode] = useState<'global' | 'restricted'>('global');
  const [loading, setLoading] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);

  useEffect(() => {
    async function loadDataResidency() {
      try {
        const res = await securityPolicyApi.getDataResidency();
        if (res) {
          setPrimaryRegion(res.primaryRegion);
          setResidencyMode(res.dataResidencyMode as any);
        }
      } catch {
        // Handled
      }
    }
    loadDataResidency();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setSavedSuccess(false);

    try {
      await securityPolicyApi.updateDataResidency({
        primaryRegion,
        allowedRegions: [primaryRegion, 'us-west', 'eu-west', 'ap-south'],
        failoverRegions: ['us-west'],
        dataResidencyMode: residencyMode,
      });
      setSavedSuccess(true);
    } catch (err: any) {
      notify.error(err.message || 'Failed to update data residency policy');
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
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white mt-2"><T k="ui.settingsDataResidency.dataResidencyRegionalPolicy" /></h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          <T k="ui.settingsDataResidency.configureMultiRegionDataStorage" />
        </p>
      </div>

      {savedSuccess && (
        <div className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 p-4 rounded-xl text-sm text-emerald-800 dark:text-emerald-300">
          <T k="ui.settingsDataResidency.dataResidencyPolicySavedAnd" />
        </div>
      )}

      {/* Compliance Architecture Notice */}
      <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 p-4 rounded-xl text-xs text-amber-800 dark:text-amber-300 space-y-1">
        <div className="font-semibold"><T k="ui.settingsDataResidency.enterpriseArchitecturePolicyRouting" /></div>
        <div>
          <T k="ui.settingsDataResidency.regionalPoliciesGovernActiveService" />
        </div>
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-6">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white"><T k="ui.settingsDataResidency.primaryOperatingRegion" /></h2>

          <div className="grid grid-cols-2 gap-4">
            {[
              { id: 'us-east', name: 'US East (N. Virginia)', loc: 'North America' },
              { id: 'us-west', name: 'US West (Oregon)', loc: 'North America' },
              { id: 'eu-west', name: 'EU West (Frankfurt / Dublin)', loc: 'European Union (GDPR)' },
              { id: 'ap-south', name: 'AP South (Mumbai / Singapore)', loc: 'Asia-Pacific' },
            ].map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => setPrimaryRegion(r.id)}
                className={`border-2 rounded-xl p-4 text-left transition-all ${
                  primaryRegion === r.id
                    ? 'border-indigo-600 bg-indigo-50/50 dark:bg-indigo-950/30'
                    : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'
                }`}
              >
                <div className="flex justify-between items-center">
                  <span className="font-semibold text-slate-900 dark:text-white text-sm">{r.name}</span>
                  <Badge variant={primaryRegion === r.id ? 'primary' : 'outline'}>{r.id}</Badge>
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">{r.loc}</div>
              </button>
            ))}
          </div>

          <div className="border-t border-slate-200 dark:border-slate-800 pt-6 space-y-4">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white"><T k="ui.settingsDataResidency.residencyMode" /></h3>
            <div className="space-y-2">
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="radio"
                  name="residencyMode"
                  value="global"
                  checked={residencyMode === 'global'}
                  onChange={() => setResidencyMode('global')}
                  className="mt-1 text-indigo-600"
                />
                <div>
                  <div className="text-sm font-medium text-slate-900 dark:text-white"><T k="ui.settingsDataResidency.globalRoutingEdgeCaching" /></div>
                  <div className="text-xs text-slate-500"><T k="ui.settingsDataResidency.fastestGlobalPublishingLatencyWith" /></div>
                </div>
              </label>

              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="radio"
                  name="residencyMode"
                  value="restricted"
                  checked={residencyMode === 'restricted'}
                  onChange={() => setResidencyMode('restricted')}
                  className="mt-1 text-indigo-600"
                />
                <div>
                  <div className="text-sm font-medium text-slate-900 dark:text-white"><T k="ui.settingsDataResidency.strictRegionalIsolation" /></div>
                  <div className="text-xs text-slate-500"><T k="ui.settingsDataResidency.restrictsAllBackgroundMetricAggregation" /></div>
                </div>
              </label>
            </div>
          </div>

          <div className="flex justify-end pt-4">
            <Button variant="primary" type="submit" isLoading={loading}>
              <T k="ui.settingsDataResidency.saveResidencyPolicy" />
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
}
