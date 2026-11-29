import { z } from 'zod';
import { objectIdSchema, slugSchema } from './common';

// --- Enterprise SSO ---
export const samlConfigSchema = z.object({
  entityId: z.string().min(3),
  ssoUrl: z.string().url(),
  certificate: z.string().min(20), // X.509 PEM or Base64 cert
  audience: z.string().min(3),
  nameIdFormat: z.string().optional(),
  attributeMapping: z.object({
    email: z.string().default('email'),
    firstName: z.string().default('firstName').optional(),
    lastName: z.string().default('lastName').optional(),
  }),
});

export const oidcConfigSchema = z.object({
  issuer: z.string().url(),
  clientId: z.string().min(2),
  clientSecret: z.string().min(2),
  authorizationEndpoint: z.string().url().optional(),
  tokenEndpoint: z.string().url().optional(),
  userInfoEndpoint: z.string().url().optional(),
  scopes: z.array(z.string()).default(['openid', 'profile', 'email']),
});

export const enterpriseSsoConfigSchema = z.object({
  providerType: z.enum(['saml', 'oidc']),
  enabled: z.boolean().default(true),
  domainIds: z.array(objectIdSchema).optional(),
  saml: samlConfigSchema.optional(),
  oidc: oidcConfigSchema.optional(),
  enforceSso: z.boolean().default(false),
});

export const updateEnterpriseSsoConfigSchema = enterpriseSsoConfigSchema.partial();

// --- Enterprise Domains ---
export const createEnterpriseDomainSchema = z.object({
  domain: z
    .string()
    .min(3)
    .max(255)
    .regex(/^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/, 'Invalid domain format')
    .toLowerCase(),
  verificationMethod: z.enum(['dns_txt', 'email', 'manual']).default('dns_txt'),
});

// --- SCIM ---
export const createScimTokenSchema = z.object({
  name: z.string().min(2).max(100),
  expiresInDays: z.number().int().min(1).max(365).optional(),
});

// --- Security Policies ---
export const ipCidrSchema = z
  .string()
  .regex(
    /^((25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)(\/([0-9]|[1-2][0-9]|3[0-2]))?$/,
    'Invalid IPv4 or CIDR address'
  );

export const organizationSecurityPolicySchema = z.object({
  enforceSso: z.boolean().optional(),
  allowedEmailDomains: z.array(z.string().min(2)).optional(),
  ipAllowlist: z.array(ipCidrSchema).optional(),
  sessionMaxAgeHours: z.number().int().min(1).max(720).optional(),
  idleSessionTimeoutMinutes: z.number().int().min(5).max(1440).optional(),
  requireMfa: z.boolean().optional(),
  allowedAuthMethods: z.array(z.string()).optional(),
  restrictApiKeyCreation: z.boolean().optional(),
  restrictExternalIntegrations: z.boolean().optional(),
  allowedRegions: z.array(z.string()).optional(),
});

// --- Custom Metrics ---
export const createCustomMetricSchema = z.object({
  name: z.string().min(2).max(100),
  key: slugSchema,
  description: z.string().max(500).optional(),
  formula: z.string().min(1).max(200),
  format: z.enum(['percentage', 'number', 'currency']).default('number'),
});

// --- Dashboards & Widgets ---
export const dashboardWidgetSchema = z.object({
  id: z.string(),
  title: z.string().min(1).max(100),
  type: z.enum([
    'metric_card',
    'time_series_chart',
    'bar_chart',
    'pie_chart',
    'data_table',
    'leaderboard',
    'growth_chart',
    'heatmap',
    'comparison_widget',
  ]),
  metrics: z.array(z.string()).min(1),
  provider: z.string().optional(),
  timeframe: z.string().optional(),
  config: z.record(z.string(), z.unknown()).optional(),
});

export const dashboardLayoutSchema = z.object({
  widgetId: z.string(),
  x: z.number().int().min(0),
  y: z.number().int().min(0),
  w: z.number().int().min(1),
  h: z.number().int().min(1),
});

export const createDashboardSchema = z.object({
  name: z.string().min(2).max(100),
  description: z.string().max(500).optional(),
  layout: z.array(dashboardLayoutSchema).default([]),
  widgets: z.array(dashboardWidgetSchema).default([]),
  visibility: z.enum(['private', 'workspace', 'organization']).default('workspace'),
});

export const updateDashboardSchema = createDashboardSchema.partial();

// --- Competitor Profile ---
export const createCompetitorProfileSchema = z.object({
  name: z.string().min(2).max(100),
  provider: z.string().min(2),
  externalAccountId: z.string().min(1),
  profileUrl: z.string().url().optional(),
  tags: z.array(z.string()).default([]),
  trackingEnabled: z.boolean().default(true),
});

// --- Legal Holds ---
export const createLegalHoldSchema = z.object({
  name: z.string().min(2).max(100),
  description: z.string().max(1000).optional(),
  scope: z.object({
    users: z.array(objectIdSchema).optional(),
    workspaces: z.array(objectIdSchema).optional(),
    contentIds: z.array(objectIdSchema).optional(),
    dataTypes: z.array(z.string()).optional(),
  }),
});

// --- Compliance Reports ---
export const createComplianceReportSchema = z.object({
  reportType: z.enum([
    'access',
    'security_policy',
    'audit',
    'data_retention',
    'legal_hold',
    'user_activity',
    'integration_access',
  ]),
  parameters: z.record(z.string(), z.unknown()).optional(),
});

// --- Data Residency ---
export const updateDataResidencyPolicySchema = z.object({
  primaryRegion: z.enum(['us-east', 'us-west', 'eu-west', 'ap-south']),
  allowedRegions: z.array(z.enum(['us-east', 'us-west', 'eu-west', 'ap-south'])),
  failoverRegions: z.array(z.enum(['us-east', 'us-west', 'eu-west', 'ap-south'])).default([]),
  dataResidencyMode: z.enum(['global', 'restricted']).default('global'),
});

// --- Global Search Query ---
export const enterpriseSearchQuerySchema = z.object({
  q: z.string().default(''),
  workspaceId: objectIdSchema.optional(),
  resourceTypes: z
    .union([z.string(), z.array(z.string())])
    .transform((val) => (typeof val === 'string' ? val.split(',') : val))
    .optional(),
  providers: z
    .union([z.string(), z.array(z.string())])
    .transform((val) => (typeof val === 'string' ? val.split(',') : val))
    .optional(),
  tags: z
    .union([z.string(), z.array(z.string())])
    .transform((val) => (typeof val === 'string' ? val.split(',') : val))
    .optional(),
  startDate: z.coerce.date().optional(),
  endDate: z.coerce.date().optional(),
  offset: z.coerce.number().int().min(0).default(0),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
