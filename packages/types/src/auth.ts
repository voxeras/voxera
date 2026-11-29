import type { OnboardingMetadata } from './models';

export interface AuthenticatedUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  status: UserStatus;
  platformRole: PlatformRole;
  emailVerified: boolean;
  avatar?: string | null;
  onboardingCompleted?: boolean;
  onboardingStep?: number;
  onboardingMetadata?: OnboardingMetadata;
  checklistDismissed?: boolean;
  locale?: string;
  timezone?: string;
  theme?: 'light' | 'dark' | 'system';
  density?: 'comfortable' | 'compact';
}

export interface TenantContext {
  userId: string;
  email: string;
  organizationId: string;
  workspaceId: string | null;
  orgRole: OrgRole;
  workspaceRole: WorkspaceRole | null;
  permissions: string[];
  requestId: string;
}

export type OrgRole = 'owner' | 'admin' | 'member';

export type WorkspaceRole = 'manager' | 'editor' | 'contributor' | 'analyst' | 'viewer';

export type PlatformRole = 'platform_admin' | 'user';

export type UserStatus = 'active' | 'suspended' | 'deactivated';

export type MembershipStatus = 'active' | 'invited' | 'suspended';

export interface JwtAccessTokenPayload {
  sub: string; // userId
  email: string;
  type: 'access';
  sessionId: string;
  orgId?: string | null;
  wsId?: string | null;
  orgRole?: OrgRole;
  iat: number;
  exp: number;
}

export interface JwtRefreshTokenPayload {
  sub: string; // userId
  sessionId: string;
  tokenFamily: string;
  type: 'refresh';
  iat: number;
  exp: number;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export interface SessionInfo {
  id: string;
  userId: string;
  userAgent: string;
  ipAddress: string;
  deviceInfo: DeviceInfo;
  isActive: boolean;
  lastUsedAt: Date;
  createdAt: Date;
  isCurrent?: boolean;
}

export interface DeviceInfo {
  browser: string;
  os: string;
  device: string;
}

export interface OAuthUserProfile {
  provider: 'google' | 'microsoft' | 'apple' | 'github';
  providerAccountId: string;
  email: string;
  emailVerified: boolean;
  firstName: string;
  lastName: string;
  avatar: string | null;
  rawProfile: Record<string, unknown>;
}
