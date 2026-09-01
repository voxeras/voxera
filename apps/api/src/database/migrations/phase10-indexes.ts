import mongoose from 'mongoose';
import { EnterpriseSsoConfigurationModel } from '../models/enterprise-sso-configuration.model';
import { EnterpriseDomainModel } from '../models/enterprise-domain.model';
import { ScimProvisioningTokenModel } from '../models/scim-provisioning-token.model';
import { OrganizationSecurityPolicyModel } from '../models/organization-security-policy.model';
import { DataResidencyPolicyModel } from '../models/data-residency-policy.model';
import { SocialMetricSnapshotModel } from '../models/social-metric-snapshot.model';
import { CustomMetricDefinitionModel } from '../models/custom-metric-definition.model';
import { AnalyticsDashboardModel } from '../models/analytics-dashboard.model';
import { AnalyticsAnomalyModel } from '../models/analytics-anomaly.model';
import { CompetitorProfileModel } from '../models/competitor-profile.model';
import { LegalHoldModel } from '../models/legal-hold.model';
import { ComplianceReportModel } from '../models/compliance-report.model';

export async function runPhase10IndexMigration(): Promise<void> {
  if (mongoose.connection.readyState !== 1) {
    return;
  }

  await Promise.all([
    EnterpriseSsoConfigurationModel.syncIndexes(),
    EnterpriseDomainModel.syncIndexes(),
    ScimProvisioningTokenModel.syncIndexes(),
    OrganizationSecurityPolicyModel.syncIndexes(),
    DataResidencyPolicyModel.syncIndexes(),
    SocialMetricSnapshotModel.syncIndexes(),
    CustomMetricDefinitionModel.syncIndexes(),
    AnalyticsDashboardModel.syncIndexes(),
    AnalyticsAnomalyModel.syncIndexes(),
    CompetitorProfileModel.syncIndexes(),
    LegalHoldModel.syncIndexes(),
    ComplianceReportModel.syncIndexes(),
  ]);
}
