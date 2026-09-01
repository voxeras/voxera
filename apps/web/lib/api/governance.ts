import { apiClient } from './client';
import { LegalHold, ComplianceReport, AuditIntegrityResult } from '@voxera/types';

export const governanceApi = {
  // Legal Holds
  listHolds: async () => {
    return apiClient.get<LegalHold[]>('/api/v1/governance/legal-holds');
  },

  createHold: async (data: {
    name: string;
    description?: string;
    scope: { users?: string[]; workspaces?: string[]; contentIds?: string[]; dataTypes?: string[] };
  }) => {
    return apiClient.post<LegalHold>('/api/v1/governance/legal-holds', data);
  },

  releaseHold: async (holdId: string) => {
    return apiClient.post<LegalHold>(`/api/v1/governance/legal-holds/${holdId}/release`);
  },

  // Compliance Reports
  listReports: async () => {
    return apiClient.get<ComplianceReport[]>('/api/v1/governance/compliance/reports');
  },

  requestReport: async (reportType: string, parameters?: Record<string, unknown>) => {
    return apiClient.post<ComplianceReport>('/api/v1/governance/compliance/reports', {
      reportType,
      parameters,
    });
  },

  getReport: async (reportId: string) => {
    return apiClient.get<ComplianceReport>(`/api/v1/governance/compliance/reports/${reportId}`);
  },

  // Audit Integrity
  verifyAuditIntegrity: async () => {
    return apiClient.post<AuditIntegrityResult>('/api/v1/governance/audit/verify-integrity');
  },
};
