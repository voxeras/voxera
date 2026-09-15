'use client';

import React from 'react';
import Link from 'next/link';
import { Button, Badge } from '@voxera/ui';

export default function EnterpriseSettingsPage() {
  return (
    <div className="max-w-6xl mx-auto p-8 space-y-8">
      <div>
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">Enterprise Platform & Identity</h1>
          <Badge variant="primary">Enterprise</Badge>
        </div>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Manage enterprise single sign-on (SAML/OIDC), verified domains, SCIM 2.0 provisioning, security policies, and data residency.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {/* Single Sign-On */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col justify-between">
          <div>
            <div className="w-10 h-10 rounded-lg bg-indigo-50 dark:bg-indigo-950/50 flex items-center justify-center text-indigo-600 dark:text-indigo-400 font-semibold mb-4">
              SSO
            </div>
            <h3 className="font-semibold text-slate-900 dark:text-white text-lg">Single Sign-On (SAML & OIDC)</h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-2">
              Configure identity provider connections (Okta, Azure AD, Google Workspace, PingIdentity) and enforce mandatory SSO.
            </p>
          </div>
          <div className="mt-6">
            <Link href="/settings/enterprise/sso">
              <Button variant="primary" className="w-full">Configure SSO</Button>
            </Link>
          </div>
        </div>

        {/* Verified Domains */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col justify-between">
          <div>
            <div className="w-10 h-10 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 flex items-center justify-center text-emerald-600 dark:text-emerald-400 font-semibold mb-4">
              DNS
            </div>
            <h3 className="font-semibold text-slate-900 dark:text-white text-lg">Verified Enterprise Domains</h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-2">
              Claim and verify company email domains via DNS TXT records to enable automatic tenant binding and collision protection.
            </p>
          </div>
          <div className="mt-6">
            <Link href="/settings/enterprise/domains">
              <Button variant="outline" className="w-full">Manage Domains</Button>
            </Link>
          </div>
        </div>

        {/* SCIM 2.0 Provisioning */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col justify-between">
          <div>
            <div className="w-10 h-10 rounded-lg bg-violet-50 dark:bg-violet-950/50 flex items-center justify-center text-violet-600 dark:text-violet-400 font-semibold mb-4">
              SCIM
            </div>
            <h3 className="font-semibold text-slate-900 dark:text-white text-lg">SCIM 2.0 User Provisioning</h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-2">
              Automate user lifecycle management, group role assignments, and instant deprovisioning from your Identity Provider.
            </p>
          </div>
          <div className="mt-6">
            <Link href="/settings/enterprise/scim">
              <Button variant="outline" className="w-full">Provisioning Tokens</Button>
            </Link>
          </div>
        </div>

        {/* Security Policies */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col justify-between">
          <div>
            <div className="w-10 h-10 rounded-lg bg-rose-50 dark:bg-rose-950/50 flex items-center justify-center text-rose-600 dark:text-rose-400 font-semibold mb-4">
              SEC
            </div>
            <h3 className="font-semibold text-slate-900 dark:text-white text-lg">Organization Security Policies</h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-2">
              Restrict network access via IPv4/IPv6 CIDR allowlists, configure session idle limits, and enforce multi-factor authentication.
            </p>
          </div>
          <div className="mt-6">
            <Link href="/settings/security-policies">
              <Button variant="outline" className="w-full">Security Center</Button>
            </Link>
          </div>
        </div>

        {/* Data Residency */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col justify-between">
          <div>
            <div className="w-10 h-10 rounded-lg bg-sky-50 dark:bg-sky-950/50 flex items-center justify-center text-sky-600 dark:text-sky-400 font-semibold mb-4">
              GEO
            </div>
            <h3 className="font-semibold text-slate-900 dark:text-white text-lg">Data Residency & Multi-Region</h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-2">
              Configure geographic data boundaries, primary hosting regions, and disaster recovery failover policies.
            </p>
          </div>
          <div className="mt-6">
            <Link href="/settings/data-residency">
              <Button variant="outline" className="w-full">Residency Policies</Button>
            </Link>
          </div>
        </div>

        {/* Compliance & Legal Holds */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col justify-between">
          <div>
            <div className="w-10 h-10 rounded-lg bg-amber-50 dark:bg-amber-950/50 flex items-center justify-center text-amber-600 dark:text-amber-400 font-semibold mb-4">
              LAW
            </div>
            <h3 className="font-semibold text-slate-900 dark:text-white text-lg">Compliance & Legal Holds</h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-2">
              Create preservation holds override retention policies, generate audited compliance certificates, and verify cryptographic audit hash chains.
            </p>
          </div>
          <div className="mt-6">
            <Link href="/settings/compliance">
              <Button variant="outline" className="w-full">Compliance Hub</Button>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
