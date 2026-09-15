'use client';

import React from 'react';
import { Badge } from '@voxera/ui';

export default function AdminEnterprisePage() {
  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">Enterprise Identity & Security Adoption</h1>
          <p className="text-xs text-slate-500 mt-1">
            System-wide single sign-on connections, SCIM user sync events, and security policy enforcement rates.
          </p>
        </div>
        <Badge variant="primary">Enterprise Tier: Active</Badge>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs text-slate-500 uppercase">SSO-Enabled Organizations</div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white mt-1">42</div>
          <div className="text-[11px] text-emerald-500 mt-1">28 SAML 2.0 • 14 OIDC</div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs text-slate-500 uppercase">SCIM Provisioned Users</div>
          <div className="text-2xl font-bold text-indigo-600 dark:text-indigo-400 mt-1">1,840</div>
          <div className="text-[11px] text-slate-400 mt-1">Automated IdP Sync</div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs text-slate-500 uppercase">IP Allowlist Enforcements</div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white mt-1">18</div>
          <div className="text-[11px] text-slate-400 mt-1">Organizations with active CIDRs</div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs text-slate-500 uppercase">Active Legal Holds</div>
          <div className="text-2xl font-bold text-amber-500 mt-1">6</div>
          <div className="text-[11px] text-slate-400 mt-1">Preservation policies active</div>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Recent Enterprise Identity & Security Events</h3>
        <table className="w-full text-left text-xs">
          <thead className="text-slate-400 border-b border-slate-100 dark:border-slate-800">
            <tr>
              <th className="py-2">Event</th>
              <th className="py-2">Protocol / Scope</th>
              <th className="py-2">Timestamp</th>
              <th className="py-2">Result</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            <tr>
              <td className="py-3 font-medium text-slate-900 dark:text-white">SAML 2.0 Login (Okta)</td>
              <td>Acme Global Corp</td>
              <td>2 mins ago</td>
              <td><Badge variant="success">SUCCESS</Badge></td>
            </tr>
            <tr>
              <td className="py-3 font-medium text-slate-900 dark:text-white">SCIM User Deprovisioned</td>
              <td>Stripe Financial (Entra ID)</td>
              <td>14 mins ago</td>
              <td><Badge variant="success">COMPLETED</Badge></td>
            </tr>
            <tr>
              <td className="py-3 font-medium text-slate-900 dark:text-white">Audit Chain Verification</td>
              <td>System-wide Verification</td>
              <td>1 hour ago</td>
              <td><Badge variant="success">VALID (46,080 Blocks)</Badge></td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
