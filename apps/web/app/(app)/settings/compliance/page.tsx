'use client';

import { T } from '@/components/i18n/t';
import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { Button, Badge } from '@voxera/ui';
import { governanceApi } from '@/lib/api/governance';
import { ComplianceReport, AuditIntegrityResult } from '@voxera/types';
import { notify } from '@/lib/feedback/notify';
import { fmt } from '../../../../lib/i18n/format';

export default function CompliancePage() {
  const [reports, setReports] = useState<ComplianceReport[]>([]);
  const [reportType, setReportType] = useState('access');
  const [integrityResult, setIntegrityResult] = useState<AuditIntegrityResult | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [requesting, setRequesting] = useState(false);

  useEffect(() => {
    loadReports();
  }, []);

  const loadReports = async () => {
    try {
      const res = await governanceApi.listReports();
      if (res) setReports(res);
    } catch {
      // Handled
    }
  };

  const handleRequestReport = async () => {
    setRequesting(true);
    try {
      await governanceApi.requestReport(reportType);
      await loadReports();
    } catch (err: any) {
      notify.error(err.message || 'Failed to request compliance report');
    } finally {
      setRequesting(false);
    }
  };

  const handleVerifyIntegrity = async () => {
    setVerifying(true);
    try {
      const res = await governanceApi.verifyAuditIntegrity();
      if (res) setIntegrityResult(res);
    } catch (err: any) {
      notify.error(err.message || 'Audit integrity check failed');
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto p-8 space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-3">
            <Link href="/settings/enterprise" className="text-sm text-slate-500 hover:text-slate-700 dark:hover:text-slate-300">
              &larr; Enterprise Hub
            </Link>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white mt-2"><T k="ui.settingsCompliance.complianceAuditIntegrity" /></h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            <T k="ui.settingsCompliance.generateAuditedSoc2GdprCompliance" />
          </p>
        </div>
        <Link href="/settings/legal-holds">
          <Button variant="outline"><T k="ui.settingsCompliance.manageLegalHoldsRarr" /></Button>
        </Link>
      </div>

      {/* Audit Chain Cryptographic Verification */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white"><T k="ui.settingsCompliance.cryptographicAuditChainIntegrity" /></h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              <T k="ui.settingsCompliance.validatesThatNoAuditRecords" />
            </p>
          </div>
          <Button variant="primary" onClick={handleVerifyIntegrity} isLoading={verifying}>
            <T k="ui.settingsCompliance.verifyHashChain" />
          </Button>
        </div>

        {integrityResult && (
          <div className={`p-4 rounded-xl border text-xs space-y-1 ${
            integrityResult.valid
              ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300'
              : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300'
          }`}>
            <div className="font-bold">
              {integrityResult.valid ? '✓ Cryptographic Chain Valid (No Tampering Detected)' : '⚠ Chain Integrity Failure'}
            </div>
            <div><T k="ui.settingsCompliance.recordsVerified" />{' '}{integrityResult.totalRecordsChecked}</div>
            <div><T k="ui.settingsCompliance.lastBlockHash" />{' '}<span className="font-mono">{integrityResult.lastValidHash?.slice(0, 24)}...</span></div>
          </div>
        )}
      </div>

      {/* Generate Compliance Report */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
        <h2 className="text-base font-semibold text-slate-900 dark:text-white"><T k="ui.settingsCompliance.generateCompliancePackage" /></h2>
        <div className="flex gap-3">
          <select
            value={reportType}
            onChange={(e) => setReportType(e.target.value)}
            className="flex-1 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 p-2.5 text-slate-900 dark:text-white"
          >
            <option value="access"><T k="ui.settingsCompliance.accessControlRoleMembershipReport" /></option>
            <option value="security_policy"><T k="ui.settingsCompliance.securityPolicyIpAllowlistAudit" /></option>
            <option value="audit"><T k="ui.settingsCompliance.comprehensiveActivityAuditTrailExport" /></option>
            <option value="data_retention"><T k="ui.settingsCompliance.dataRetentionDeletionReconciliation" /></option>
            <option value="legal_hold"><T k="ui.settingsCompliance.activeLegalHoldsPreservationSummary" /></option>
          </select>
          <Button variant="primary" onClick={handleRequestReport} isLoading={requesting}>
            <T k="ui.settingsCompliance.generateReport" />
          </Button>
        </div>
      </div>

      {/* Compliance Reports History */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800 text-slate-500">
            <tr>
              <th className="p-4 font-medium"><T k="ui.settingsCompliance.reportType" /></th>
              <th className="p-4 font-medium"><T k="int.status" /></th>
              <th className="p-4 font-medium"><T k="ui.settingsCompliance.generated" /></th>
              <th className="p-4 font-medium text-right"><T k="ui.settingsCompliance.download" /></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
            {reports.length === 0 ? (
              <tr>
                <td colSpan={4} className="p-8 text-center text-slate-500">
                  <T k="ui.settingsCompliance.noComplianceReportsGeneratedYet" />
                </td>
              </tr>
            ) : (
              reports.map((r) => (
                <tr key={r._id}>
                  <td className="p-4 font-semibold text-slate-900 dark:text-white uppercase">{r.reportType}</td>
                  <td className="p-4">
                    <Badge variant={r.status === 'completed' ? 'success' : 'warning'}>
                      {r.status.toUpperCase()}
                    </Badge>
                  </td>
                  <td className="p-4 text-xs text-slate-500">{fmt.dateTime(r.createdAt)}</td>
                  <td className="p-4 text-right">
                    {r.downloadUrl && (
                      <a href={r.downloadUrl} target="_blank" rel="noreferrer">
                        <Button size="sm" variant="outline"><T k="ui.settingsBillingInvoices.downloadPdf" /></Button>
                      </a>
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
