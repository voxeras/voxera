import mongoose from 'mongoose';
import { EnterpriseSsoConfigurationModel } from '@voxera/db/models/enterprise-sso-configuration.model';
import { EnterpriseDomainModel } from '@voxera/db/models/enterprise-domain.model';
import { ScimProvisioningTokenModel } from '@voxera/db/models/scim-provisioning-token.model';
import { OrganizationSecurityPolicyModel } from '@voxera/db/models/organization-security-policy.model';
import { DataResidencyPolicyModel } from '@voxera/db/models/data-residency-policy.model';
import { SocialMetricSnapshotModel } from '@voxera/db/models/social-metric-snapshot.model';
import { CustomMetricDefinitionModel } from '@voxera/db/models/custom-metric-definition.model';
import { AnalyticsDashboardModel } from '@voxera/db/models/analytics-dashboard.model';
import { AnalyticsAnomalyModel } from '@voxera/db/models/analytics-anomaly.model';
import { CompetitorProfileModel } from '@voxera/db/models/competitor-profile.model';
import { LegalHoldModel } from '@voxera/db/models/legal-hold.model';
import { ComplianceReportModel } from '@voxera/db/models/compliance-report.model';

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
