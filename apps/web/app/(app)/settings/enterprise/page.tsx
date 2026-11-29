'use client';

import { T } from '@/components/i18n/t';
import React from 'react';
import Link from 'next/link';
import { Button, Badge } from '@voxera/ui';

export default function EnterpriseSettingsPage() {
  return (
    <div className="max-w-6xl mx-auto p-8 space-y-8">
      <div>
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white"><T k="ui.settingsEnterprise.enterprisePlatformIdentity" /></h1>
          <Badge variant="primary"><T k="nav.enterprise" /></Badge>
        </div>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          <T k="ui.settingsEnterprise.manageEnterpriseSingleSignOn" />
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {/* Single Sign-On */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col justify-between">
          <div>
            <div className="w-10 h-10 rounded-lg bg-indigo-50 dark:bg-indigo-950/50 flex items-center justify-center text-indigo-600 dark:text-indigo-400 font-semibold mb-4">
              {'SSO'}
            </div>
            <h3 className="font-semibold text-slate-900 dark:text-white text-lg"><T k="ui.settingsEnterprise.singleSignOnSamlOidc" /></h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-2">
              <T k="ui.settingsEnterprise.configureIdentityProviderConnectionsOkta" />
            </p>
          </div>
          <div className="mt-6">
            <Link href="/settings/enterprise/sso">
              <Button variant="primary" className="w-full"><T k="ui.settingsEnterprise.configureSso" /></Button>
            </Link>
          </div>
        </div>

        {/* Verified Domains */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col justify-between">
          <div>
            <div className="w-10 h-10 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 flex items-center justify-center text-emerald-600 dark:text-emerald-400 font-semibold mb-4">
              <T k="ui.settingsEnterprise.dns" />
            </div>
            <h3 className="font-semibold text-slate-900 dark:text-white text-lg"><T k="ui.settingsEnterpriseDomains.verifiedEnterpriseDomains" /></h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-2">
              <T k="ui.settingsEnterprise.claimAndVerifyCompanyEmail" />
            </p>
          </div>
          <div className="mt-6">
            <Link href="/settings/enterprise/domains">
              <Button variant="outline" className="w-full"><T k="ui.settingsEnterprise.manageDomains" /></Button>
            </Link>
          </div>
        </div>

        {/* SCIM 2.0 Provisioning */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col justify-between">
          <div>
            <div className="w-10 h-10 rounded-lg bg-violet-50 dark:bg-violet-950/50 flex items-center justify-center text-violet-600 dark:text-violet-400 font-semibold mb-4">
              {'SCIM'}
            </div>
            <h3 className="font-semibold text-slate-900 dark:text-white text-lg"><T k="ui.settingsEnterprise.scim20UserProvisioning" /></h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-2">
              <T k="ui.settingsEnterprise.automateUserLifecycleManagementGroup" />
            </p>
          </div>
          <div className="mt-6">
            <Link href="/settings/enterprise/scim">
              <Button variant="outline" className="w-full"><T k="ui.settingsEnterprise.provisioningTokens" /></Button>
            </Link>
          </div>
        </div>

        {/* Security Policies */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col justify-between">
          <div>
            <div className="w-10 h-10 rounded-lg bg-rose-50 dark:bg-rose-950/50 flex items-center justify-center text-rose-600 dark:text-rose-400 font-semibold mb-4">
              <T k="ui.settingsEnterprise.sec" />
            </div>
            <h3 className="font-semibold text-slate-900 dark:text-white text-lg"><T k="ui.settingsEnterprise.organizationSecurityPolicies" /></h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-2">
              <T k="ui.settingsEnterprise.restrictNetworkAccessViaIpv4" />
            </p>
          </div>
          <div className="mt-6">
            <Link href="/settings/security-policies">
              <Button variant="outline" className="w-full"><T k="ui.settingsEnterprise.securityCenter" /></Button>
            </Link>
          </div>
        </div>

        {/* Data Residency */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col justify-between">
          <div>
            <div className="w-10 h-10 rounded-lg bg-sky-50 dark:bg-sky-950/50 flex items-center justify-center text-sky-600 dark:text-sky-400 font-semibold mb-4">
              <T k="ui.settingsEnterprise.geo" />
            </div>
            <h3 className="font-semibold text-slate-900 dark:text-white text-lg"><T k="ui.settingsEnterprise.dataResidencyMultiRegion" /></h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-2">
              <T k="ui.settingsEnterprise.configureGeographicDataBoundariesPrimary" />
            </p>
          </div>
          <div className="mt-6">
            <Link href="/settings/data-residency">
              <Button variant="outline" className="w-full"><T k="ui.settingsEnterprise.residencyPolicies" /></Button>
            </Link>
          </div>
        </div>

        {/* Compliance & Legal Holds */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col justify-between">
          <div>
            <div className="w-10 h-10 rounded-lg bg-amber-50 dark:bg-amber-950/50 flex items-center justify-center text-amber-600 dark:text-amber-400 font-semibold mb-4">
              <T k="ui.settingsEnterprise.law" />
            </div>
            <h3 className="font-semibold text-slate-900 dark:text-white text-lg"><T k="ui.settingsEnterprise.complianceLegalHolds" /></h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-2">
              <T k="ui.settingsEnterprise.createPreservationHoldsOverrideRetention" />
            </p>
          </div>
          <div className="mt-6">
            <Link href="/settings/compliance">
              <Button variant="outline" className="w-full"><T k="ui.settingsEnterprise.complianceHub" /></Button>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
