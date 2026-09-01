import { EncryptedField } from './encryption';
import { BaseDocument, TenantDocument } from './models';

// --- Enterprise SSO ---
export type SsoProviderType = 'saml' | 'oidc';

export interface EnterpriseSsoConfiguration extends BaseDocument {
  organizationId: string;
  providerType: SsoProviderType;
  enabled: boolean;
  domainIds: string[];
  saml?: {
    entityId: string;
    ssoUrl: string;
    certificateEncrypted: EncryptedField;
    audience: string;
    nameIdFormat?: string;
    attributeMapping: {
      email: string;
      firstName?: string;
      lastName?: string;
    };
  };
  oidc?: {
    issuer: string;
    clientId: string;
    clientSecretEncrypted: EncryptedField;
    authorizationEndpoint?: string;
    tokenEndpoint?: string;
    userInfoEndpoint?: string;
    scopes: string[];
  };
  enforceSso: boolean;
}

// --- Enterprise Domains ---
export type DomainVerificationMethod = 'dns_txt' | 'email' | 'manual';
export type DomainVerificationStatus = 'pending' | 'verified' | 'failed' | 'revoked';

export interface EnterpriseDomain extends BaseDocument {
  organizationId: string;
  domain: string;
  verificationMethod: DomainVerificationMethod;
  verificationTokenHash: string;
  verifiedAt?: Date;
  status: DomainVerificationStatus;
}

// --- SCIM 2.0 ---
export type ScimTokenStatus = 'active' | 'revoked' | 'expired';

export interface ScimProvisioningToken extends BaseDocument {
  organizationId: string;
  tokenHash: string;
  name: string;
  status: ScimTokenStatus;
  createdBy: string;
  expiresAt?: Date;
  lastUsedAt?: Date;
}

// --- Security Policies ---
export interface OrganizationSecurityPolicy extends BaseDocument {
  organizationId: string;
  enforceSso: boolean;
  allowedEmailDomains: string[];
  ipAllowlist: string[];
  sessionMaxAgeHours: number;
  idleSessionTimeoutMinutes: number;
  requireMfa: boolean;
  allowedAuthMethods: string[];
  restrictApiKeyCreation: boolean;
  restrictExternalIntegrations: boolean;
  allowedRegions: string[];
}

// --- Data Residency ---
export interface DataResidencyPolicy extends BaseDocument {
  organizationId: string;
  primaryRegion: string;
  allowedRegions: string[];
  failoverRegions: string[];
  dataResidencyMode: 'global' | 'restricted';
}

// --- Analytics Dashboards & Widgets ---
export type DashboardVisibility = 'private' | 'workspace' | 'organization';

export type WidgetType =
  | 'metric_card'
  | 'time_series_chart'
  | 'bar_chart'
  | 'pie_chart'
  | 'data_table'
  | 'leaderboard'
  | 'growth_chart'
  | 'heatmap'
  | 'comparison_widget';

export interface DashboardLayout {
  widgetId: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface DashboardWidget {
  id: string;
  title: string;
  type: WidgetType;
  metrics: string[];
  provider?: string;
  timeframe?: string;
  config?: Record<string, unknown>;
}

export interface AnalyticsDashboard extends TenantDocument {
  workspaceId?: string;
  name: string;
  description?: string;
  layout: DashboardLayout[];
  widgets: DashboardWidget[];
  visibility: DashboardVisibility;
  createdBy: string;
}

// --- Custom Metrics & Anomalies ---
export interface CustomMetricDefinition extends TenantDocument {
  name: string;
  key: string;
  description?: string;
  formula: string; // e.g. (engagement / reach) * 100
  format: 'percentage' | 'number' | 'currency';
  createdBy: string;
}

export type AnomalySeverity = 'info' | 'warning' | 'critical';
export type AnomalyStatus = 'detected' | 'acknowledged' | 'dismissed' | 'resolved';

export interface AnalyticsAnomaly extends TenantDocument {
  workspaceId?: string;
  provider: string;
  metric: string;
  severity: AnomalySeverity;
  status: AnomalyStatus;
  expectedValue: number;
  actualValue: number;
  deviationPercentage: number;
  zScore: number;
  detectedAt: Date;
  acknowledgedBy?: string;
  acknowledgedAt?: Date;
}

// --- Competitor Intelligence ---
export interface CompetitorProfile extends TenantDocument {
  name: string;
  provider: string;
  externalAccountId: string;
  profileUrl?: string;
  tags: string[];
  trackingEnabled: boolean;
  createdBy: string;
}

// --- Governance & Legal Holds ---
export type LegalHoldStatus = 'active' | 'released';

export interface LegalHoldScope {
  users?: string[];
  workspaces?: string[];
  contentIds?: string[];
  dataTypes?: string[];
}

export interface LegalHold extends TenantDocument {
  name: string;
  description?: string;
  scope: LegalHoldScope;
  status: LegalHoldStatus;
  createdBy: string;
  releasedAt?: Date;
  releasedBy?: string;
}

export type ComplianceReportType =
  | 'access'
  | 'security_policy'
  | 'audit'
  | 'data_retention'
  | 'legal_hold'
  | 'user_activity'
  | 'integration_access';

export type ComplianceReportStatus = 'requested' | 'generating' | 'completed' | 'failed';

export interface ComplianceReport extends TenantDocument {
  reportType: ComplianceReportType;
  status: ComplianceReportStatus;
  requestedBy: string;
  downloadUrl?: string;
  expiresAt?: Date;
  error?: string;
  parameters?: Record<string, unknown>;
}

export interface AuditIntegrityResult {
  valid: boolean;
  totalRecordsChecked: number;
  tamperedRecordIds: string[];
  lastValidHash?: string;
  verifiedAt: Date;
}
