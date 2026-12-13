// Core domain model types reflecting the database schema
import type { OrgRole, WorkspaceRole, PlatformRole, UserStatus, MembershipStatus, DeviceInfo } from './auth';
import type { EncryptedField } from './encryption';

/** Base fields present on all documents */
export interface BaseDocument {
  _id: string;
  createdAt: Date;
  updatedAt: Date;
}

/** Base fields for soft-deletable documents */
export interface SoftDeletableDocument extends BaseDocument {
  deletedAt: Date | null;
}

/** Base fields for tenant-scoped documents */
export interface TenantDocument extends SoftDeletableDocument {
  organizationId: string;
}

/** Base fields for workspace-scoped documents */
export interface WorkspaceDocument extends TenantDocument {
  workspaceId: string;
}

// --- User ---
export interface User extends SoftDeletableDocument {
  email: string;
  emailVerified: boolean;
  passwordHash: string | null;
  firstName: string;
  lastName: string;
  avatar: string | null;
  timezone: string;
  locale: string;
  theme?: 'light' | 'dark' | 'system';
  density?: 'comfortable' | 'compact';
  status: UserStatus;
  lastLoginAt: Date | null;
  mfaEnabled: boolean;
  mfaSecret: EncryptedField | null;
  platformRole: PlatformRole;
  notificationPreferences: NotificationPreferences;
  onboardingCompleted?: boolean;
  onboardingStep?: number;
  onboardingMetadata?: OnboardingMetadata;
  checklistDismissed?: boolean;
}

export interface OnboardingMetadata {
  role?: string;
  companySize?: string;
  primaryGoals?: string[];
  intendedChannels?: string[];
  selectedPlan?: string;
  billingInterval?: 'monthly' | 'yearly';
  currency?: string;
  skippedAt?: Date | string | null;
  completedAt?: Date | string | null;
}

export interface NotificationPreferences {
  email: boolean;
  inApp: boolean;
  push: boolean;
}

// --- Auth Identity ---
export interface AuthIdentity extends BaseDocument {
  userId: string;
  provider: AuthProviderType;
  providerAccountId: string;
  providerEmail: string | null;
  profileData: Record<string, unknown>;
  metadata: Record<string, unknown>;
}

export type AuthProviderType = 'local' | 'google' | 'microsoft' | 'apple' | 'github';

// --- Session ---
export interface Session extends BaseDocument {
  userId: string;
  refreshTokenHash: string;
  tokenFamily: string;
  userAgent: string;
  ipAddress: string;
  deviceInfo: DeviceInfo;
  isValid: boolean;
  expiresAt: Date;
  lastActiveAt: Date;
}

// --- Password Reset Token ---
export interface PasswordResetToken extends BaseDocument {
  userId: string;
  tokenHash: string;
  expiresAt: Date;
  usedAt: Date | null;
}

// --- Email Verification Token ---
export interface EmailVerificationToken extends BaseDocument {
  userId: string;
  tokenHash: string;
  expiresAt: Date;
  usedAt: Date | null;
}

// --- Organization ---
export interface Organization extends SoftDeletableDocument {
  name: string;
  slug: string;
  logo: string | null;
  industry: string | null;
  website: string | null;
  billingEmail: string;
  planId: string;
  subscriptionStatus: SubscriptionStatus;
  subscriptionId: string | null;
  trialEndsAt: Date | null;
  usageCounters: UsageCounters;
  settings: OrganizationSettings;
  ownerId: string;
  limitOverrides?: {
    workspaces?: number;
    socialAccounts?: number;
    members?: number;
    aiCredits?: number;
    storageMb?: number;
  } | null;
  /** White-label settings (Business and Enterprise plans). */
  branding?: OrganizationBranding;
  /** Colors, fonts and logo used by the image editor (all plans). */
  brandKit?: OrganizationBrandKit;
}

export interface OrganizationBrandKit {
  colors: string[];
  /** Small logo stored inline as a data: URL (PNG, JPEG or WebP, max 300 KB). */
  logoDataUrl: string | null;
  headingFont: string;
  bodyFont: string;
}

export interface OrganizationBranding {
  displayName?: string | null;
  primaryColor?: string | null;
  hidePoweredBy?: boolean;
}

export type SubscriptionStatus = 'trialing' | 'active' | 'past_due' | 'canceled';

export interface UsageCounters {
  workspaces: number;
  members: number;
  socialAccounts: number;
  aiCreditsUsed: number;
  storageUsedBytes: number;
  lastReconciledAt: Date | null;
}

export interface OrganizationSettings {
  defaultTimezone: string;
  defaultLocale: string;
  features: Record<string, boolean>;
}

// --- Workspace ---
export interface Workspace extends WorkspaceDocument {
  name: string;
  slug: string;
  description: string | null;
  color: string | null;
  settings: WorkspaceSettings;
  createdBy: string;
}

export interface WorkspaceSettings {
  timezone: string;
  defaultApprovalWorkflowId: string | null;
  clientViewJti?: string | null;
  clientViewExpiresAt?: Date | null;
  queueSlots?: Array<{ weekday: number; time: string; paused?: boolean }>;
  rssFeeds?: Array<{ url: string; socialProviderAccountId: string; paused?: boolean }>;
  rssSeen?: string[];
  hashtagGroups?: Array<{ name: string; tags: string[] }>;
  bioLinks?: Array<{ title: string; code: string }>;
  bioText?: string;
  bioAvatarUrl?: string;
  bioSocials?: Array<{ label: string; url: string }>;
}

// --- Memberships ---
export interface OrganizationMembership extends BaseDocument {
  userId: string;
  organizationId: string;
  orgRole: OrgRole;
  status: MembershipStatus;
  invitedBy: string | null;
  invitedAt: Date | null;
  joinedAt: Date | null;
}

export interface WorkspaceMembership extends BaseDocument {
  userId: string;
  organizationId: string;
  workspaceId: string;
  workspaceRole: WorkspaceRole;
  customRoleId: string | null;
}

// --- Invitations ---
export interface OrganizationInvitation extends BaseDocument {
  organizationId: string;
  email: string;
  orgRole: OrgRole;
  workspaceAssignments: WorkspaceAssignment[];
  tokenHash: string;
  invitedBy: string;
  expiresAt: Date;
  status: InvitationStatus;
  acceptedAt: Date | null;
  acceptedByUserId: string | null;
}

export type InvitationStatus = 'pending' | 'accepted' | 'revoked' | 'expired';

export interface WorkspaceAssignment {
  workspaceId: string;
  workspaceRole: WorkspaceRole;
}

// --- Social Accounts (Canonical Multi-Tenant Model) ---
export type SocialProviderType =
  | 'meta'
  | 'linkedin'
  | 'x'
  | 'youtube'
  | 'tiktok'
  | 'pinterest'
  | 'threads'
  | 'instagram'
  | 'facebook'
  | 'twitter'
  | 'bluesky'
  | 'reddit'
  | 'google_business'
  | 'mastodon'
  | 'whatsapp'
  | 'telegram';

export type CanonicalSocialAccountStatus =
  | 'pending'
  | 'active'
  | 'expired'
  | 'invalid'
  | 'error'
  | 'disconnected';

export interface SocialProviderAccount extends TenantDocument {
  provider: SocialProviderType;
  providerAccountId: string;
  providerAccountType: string;
  accountPurpose?: 'workspace' | 'advocacy';
  username: string;
  displayName: string;
  profilePictureUrl: string | null;
  profileUrl: string | null;
  metadata: Record<string, unknown>;
  capabilities: Record<string, unknown>;
  status: CanonicalSocialAccountStatus;
  connectedAt: Date;
  disconnectedAt: Date | null;
  lastSyncedAt: Date | null;
  createdBy: string;
}

export interface SocialAccountConnection extends BaseDocument {
  organizationId: string;
  workspaceId: string;
  socialProviderAccountId: string;
  status: 'active' | 'disconnected';
  connectedBy: string;
  connectedAt: Date;
  disconnectedAt: Date | null;
  settings: Record<string, unknown>;
}

export type SocialCredentialType =
  | 'access_token'
  | 'refresh_token'
  | 'page_access_token'
  | 'channel_token'
  | 'user_token';

export type SocialCredentialStatus = 'active' | 'expired' | 'invalid' | 'refreshing' | 'revoked';

export interface SocialProviderCredential extends BaseDocument {
  organizationId: string;
  socialProviderAccountId: string;
  provider: SocialProviderType;
  credentialType: SocialCredentialType;
  encryptedValue: EncryptedField;
  encryptionKeyVersion: number;
  expiresAt: Date | null;
  refreshAfter: Date | null;
  scopes: string[];
  tokenMetadata: Record<string, unknown>;
  status: SocialCredentialStatus;
  lastRefreshedAt: Date | null;
  lastValidatedAt: Date | null;
  refreshFailureCount: number;
}

export interface SocialConnectionSession extends BaseDocument {
  organizationId: string;
  userId: string;
  provider: SocialProviderType;
  encryptedTempCredentials: EncryptedField;
  discoveredAccounts: Array<{
    provider: SocialProviderType;
    providerAccountId: string;
    providerAccountType: string;
    username: string;
    displayName: string;
    profilePictureUrl: string | null;
    profileUrl: string | null;
    metadata: Record<string, unknown>;
    capabilities: Record<string, unknown>;
  }>;
  requestedWorkspaceIds: string[];
  status: 'pending' | 'consumed' | 'expired';
  expiresAt: Date;
  consumedAt: Date | null;
}

export interface SocialWebhookEvent extends BaseDocument {
  provider: SocialProviderType;
  providerEventId: string;
  socialProviderAccountId: string | null;
  organizationId: string | null;
  eventType: string;
  payload: Record<string, unknown>;
  processingStatus: 'pending' | 'processing' | 'processed' | 'failed' | 'ignored';
  retryCount: number;
  receivedAt: Date;
  processedAt: Date | null;
}

// ============================================================================
// PHASE 5: CONTENT DOMAIN & VERSIONING
// ============================================================================

export type ContentItemType = 'post' | 'campaign' | 'draft' | 'template' | string;

export type ContentItemStatus =
  | 'draft'
  | 'in_review'
  | 'changes_requested'
  | 'approved'
  | 'ready'
  | 'archived'
  | 'deleted';

export interface ContentItem extends WorkspaceDocument {
  title: string;
  contentType: ContentItemType;
  status: ContentItemStatus;
  createdBy: string;
  updatedBy: string;
  currentVersion: number;
  campaignId: string | null;
  labels: string[];
  tags: string[];
  notes: string | null;
  metadata: Record<string, unknown>;
}

export interface ContentSnapshot {
  title: string;
  contentType: ContentItemType;
  campaignId: string | null;
  labels: string[];
  tags: string[];
  notes: string | null;
  metadata: Record<string, unknown>;
  publicationsSummary?: Array<{
    socialProviderAccountId: string;
    provider: string;
    text: string;
    mediaCount: number;
  }>;
}

export interface ContentVersion extends BaseDocument {
  contentItemId: string;
  organizationId: string;
  workspaceId: string;
  version: number;
  snapshot: ContentSnapshot;
  changedBy: string;
  changeReason: string | null;
}

// ============================================================================
// PHASE 5: PUBLICATIONS & THREADS
// ============================================================================

export type PublicationStatus =
  | 'draft'
  | 'validating'
  | 'valid'
  | 'invalid'
  | 'pending_approval'
  | 'changes_requested'
  | 'approved'
  | 'ready'
  | 'scheduled'
  | 'paused'
  | 'publishing'
  | 'published'
  | 'failed'
  | 'retrying'
  | 'cancelled'
  | 'archived';

export type DispatchState =
  | 'pending'
  | 'claimed'
  | 'queued'
  | 'processing'
  | 'completed'
  | 'failed';

export type PublishAttemptStatus =
  | 'queued'
  | 'claimed'
  | 'processing'
  | 'provider_accepted'
  | 'published'
  | 'failed'
  | 'retry_scheduled'
  | 'cancelled'
  | 'unknown'
  | 'partial_success';

export type PublishErrorCategory =
  | 'transient'
  | 'rate_limited'
  | 'credential'
  | 'validation'
  | 'provider_rejected'
  | 'media'
  | 'network_uncertain'
  | 'permanent'
  | 'internal';

export type PublicationTargetType =
  | 'post'
  | 'reel'
  | 'story'
  | 'thread'
  | 'carousel'
  | 'short'
  | 'pin'
  | 'video'
  | 'article';

export interface PublicationThreadItem {
  position: number;
  text: string;
  mediaAssetIds: string[];
  providerOptions?: Record<string, unknown>;
}

export interface PublicationContent {
  text: string;
  hashtags: string[];
  linkUrl: string | null;
  linkPreviewId: string | null;
}

export interface ValidationIssue {
  code: string;
  field: string;
  message: string;
  metadata?: Record<string, unknown>;
}

export interface PublicationValidationState {
  isValid: boolean;
  validatedAt: Date | null;
  errors: ValidationIssue[];
  warnings: ValidationIssue[];
}

export interface Publication extends WorkspaceDocument {
  contentItemId: string;
  socialProviderAccountId: string;
  provider: SocialProviderType;
  targetType: PublicationTargetType;
  status: PublicationStatus;
  content: PublicationContent;
  mediaAssetIds: string[];
  thread: PublicationThreadItem[];
  providerOptions: Record<string, unknown>;
  validation: PublicationValidationState;
  publicationMetadata: Record<string, unknown>;
  scheduledAtUtc: Date | null;
  timezone: string | null;
  originalLocalDateTime: string | null;
  scheduledContentVersion: number | null;
  dispatchState: DispatchState;
  dispatchClaimedAt: Date | null;
  dispatchClaimedBy: string | null;
  publishedAt: Date | null;
  lastAttemptId: string | null;
  retryCount: number;
  maxRetries: number;
  providerPublicationId: string | null;
  providerPublicationUrl: string | null;
  createdBy: string;
  updatedBy: string;
}

export interface PublicationStatusHistoryEntry extends BaseDocument {
  publicationId: string;
  organizationId: string;
  workspaceId: string;
  previousStatus: PublicationStatus | null;
  nextStatus: PublicationStatus;
  source: 'user' | 'scheduler' | 'worker' | 'reconciliation' | 'system';
  actorId: string | null;
  reason: string | null;
  correlationId: string | null;
}

export interface ExecutionPlanStep {
  step: string;
  status: 'pending' | 'processing' | 'completed' | 'failed' | 'skipped';
  providerStepId?: string;
  error?: string;
}

export interface PublicationAttempt extends BaseDocument {
  organizationId: string;
  workspaceId: string;
  publicationId: string;
  contentItemId: string;
  contentVersion: number;
  socialProviderAccountId: string;
  provider: SocialProviderType;
  attemptNumber: number;
  idempotencyKey: string;
  status: PublishAttemptStatus;
  queuedAt: Date;
  startedAt: Date | null;
  completedAt: Date | null;
  failedAt: Date | null;
  providerRequestMetadata: Record<string, unknown>;
  providerResponseMetadata: Record<string, unknown>;
  providerPublicationId: string | null;
  providerPublicationUrl: string | null;
  errorCode: string | null;
  errorMessage: string | null;
  errorCategory: PublishErrorCategory | null;
  retryCount: number;
  correlationId: string | null;
  causationId: string | null;
  executionPlan: ExecutionPlanStep[];
}

export interface PublicationPreviewModel {
  publicationId: string;
  provider: SocialProviderType;
  account: {
    id: string;
    displayName: string;
    username: string;
    avatarUrl: string | null;
    accountType: string;
  };
  content: PublicationContent;
  media: Array<{
    id: string;
    url: string;
    mediaType: string;
    mimeType: string;
    width?: number;
    height?: number;
  }>;
  thread: Array<{
    position: number;
    text: string;
    media: Array<{ id: string; url: string; mediaType: string }>;
    providerOptions?: Record<string, unknown>;
  }>;
  providerOptions: Record<string, unknown>;
  linkPreview?: LinkPreview | null;
  validationWarnings: ValidationIssue[];
}

// ============================================================================
// PHASE 5: MEDIA MANAGEMENT
// ============================================================================

export type MediaType = 'image' | 'video' | 'audio' | 'document';

export type MediaProcessingStatus =
  | 'uploading'
  | 'uploaded'
  | 'processing'
  | 'ready'
  | 'failed'
  | 'deleted';

export interface MediaAsset extends WorkspaceDocument {
  storageProvider: 's3' | 'minio' | 'local';
  storageKey: string;
  originalFilename: string;
  mimeType: string;
  mediaType: MediaType;
  sizeBytes: number;
  checksum: string;
  width: number | null;
  height: number | null;
  durationSeconds: number | null;
  metadata: Record<string, unknown>;
  processingStatus: MediaProcessingStatus;
  processingError: string | null;
  createdBy: string;
}

export type MediaVariantType = 'thumbnail' | 'preview' | 'optimized' | 'provider_specific';

export interface MediaAssetVariant extends BaseDocument {
  mediaAssetId: string;
  organizationId: string;
  workspaceId: string;
  variantType: MediaVariantType;
  storageKey: string;
  mimeType: string;
  width: number | null;
  height: number | null;
  sizeBytes: number;
  metadata: Record<string, unknown>;
}

export type MediaUploadSessionStatus = 'pending' | 'completed' | 'expired' | 'aborted';

export interface MediaUploadSession extends WorkspaceDocument {
  userId: string;
  storageKey: string;
  originalFilename: string;
  mimeType: string;
  expectedSizeBytes: number;
  checksum: string | null;
  status: MediaUploadSessionStatus;
  presignedUploadUrl: string;
  uploadHeaders: Record<string, string>;
  expiresAt: Date;
  completedAt: Date | null;
  mediaAssetId: string | null;
}

// ============================================================================
// PHASE 5: LINK PREVIEW
// ============================================================================

export interface LinkPreview extends BaseDocument {
  normalizedUrl: string;
  title: string | null;
  description: string | null;
  imageUrl: string | null;
  siteName: string | null;
  metadata: Record<string, unknown>;
  fetchedAt: Date;
  expiresAt: Date;
}

// ============================================================================
// PHASE 5: APPROVAL WORKFLOW ENGINE
// ============================================================================

export type WorkflowStatus = 'active' | 'inactive' | 'archived';

export type ApprovalActorType = 'user' | 'org_role' | 'workspace_role';

export interface ApprovalActorDefinition {
  type: ApprovalActorType;
  id: string; // userId, 'owner'|'admin'|'member', or 'manager'|'editor'|'contributor'
}

export type ApprovalStepMode = 'sequential' | 'parallel';

export interface ApprovalWorkflowStepConfig {
  sequence: number;
  name: string;
  mode: ApprovalStepMode;
  assignedActors: ApprovalActorDefinition[];
  requiredApprovals: number; // For parallel e.g. 1 of N, or N of N
}

export interface ApprovalWorkflow extends TenantDocument {
  workspaceId: string | null; // null = reusable org-wide workflow
  name: string;
  description: string | null;
  status: WorkflowStatus;
  appliesTo: {
    contentTypes?: string[];
    workspaceIds?: string[];
  };
  steps: ApprovalWorkflowStepConfig[];
  createdBy: string;
}

export type ApprovalRequestStatus =
  | 'pending'
  | 'approved'
  | 'rejected'
  | 'changes_requested'
  | 'cancelled'
  | 'superseded';

export interface ApprovalRequest extends WorkspaceDocument {
  contentItemId: string;
  contentVersion: number;
  workflowId: string;
  status: ApprovalRequestStatus;
  requestedBy: string;
  requestedAt: Date;
  completedAt: Date | null;
  currentStepSequence: number;
  clientLinkJti?: string | null;
  clientLinkExpiresAt?: Date | null;
  lastRemindedAt?: Date | null;
}

export type ApprovalStepStatus =
  | 'pending'
  | 'in_progress'
  | 'approved'
  | 'rejected'
  | 'changes_requested'
  | 'skipped';

export interface ApprovalStep extends BaseDocument {
  approvalRequestId: string;
  organizationId: string;
  workspaceId: string;
  sequence: number;
  name: string;
  mode: ApprovalStepMode;
  requiredApprovals: number;
  status: ApprovalStepStatus;
  assignedActors: ApprovalActorDefinition[];
  startedAt: Date | null;
  completedAt: Date | null;
}

export type ApprovalActionType = 'approved' | 'rejected' | 'changes_requested' | 'cancelled';

export interface ApprovalAction extends BaseDocument {
  approvalRequestId: string;
  approvalStepId: string;
  organizationId: string;
  workspaceId: string;
  actorId: string; // authenticated userId who performed action
  action: ApprovalActionType;
  comment: string | null;
}

// ============================================================================
// PHASE 7: ANALYTICS & PERFORMANCE INTELLIGENCE
// ============================================================================

export type MetricEntityType = 'account' | 'content' | 'publication' | 'audience';

export interface AnalyticsMetricDimensions {
  country?: string;
  city?: string;
  ageRange?: string;
  gender?: string;
  device?: string;
  contentType?: string;
}

export interface AnalyticsMetric extends WorkspaceDocument {
  socialProviderAccountId: string;
  provider: SocialProviderType;
  entityType: MetricEntityType;
  entityId: string;
  metric: string;
  value: number;
  dimensions?: AnalyticsMetricDimensions;
  measuredAt: Date;
  collectedAt: Date;
}

export interface AnalyticsSnapshot extends WorkspaceDocument {
  socialProviderAccountId: string;
  provider: SocialProviderType;
  snapshotDate: string; // YYYY-MM-DD
  metrics: Record<string, number>;
  rawPayload?: Record<string, unknown>;
}

export interface AnalyticsAggregate extends WorkspaceDocument {
  socialProviderAccountId?: string;
  provider?: SocialProviderType;
  periodType: 'day' | 'week' | 'month';
  periodKey: string; // e.g. '2026-08-28' or '2026-W35'
  impressions: number;
  reach: number;
  engagements: number;
  engagementRate: number;
  clicks: number;
  videoViews: number;
  followersNet: number;
  postsPublishedCount: number;
}

// ============================================================================
// PHASE 7: UNIFIED INBOX & ENGAGEMENT
// ============================================================================

export type ConversationStatus = 'open' | 'pending' | 'resolved' | 'closed';
export type ConversationPriority = 'low' | 'normal' | 'high' | 'urgent';

export interface SocialConversation extends WorkspaceDocument {
  socialProviderAccountId: string;
  provider: SocialProviderType;
  providerConversationId: string;
  customer: {
    id: string;
    name: string;
    handle: string;
    avatarUrl?: string;
    email?: string;
    tags: string[];
    notes: string[];
  };
  lastMessageText: string;
  lastMessageAt: Date;
  status: ConversationStatus;
  priority: ConversationPriority;
  assignedToUserId: string | null;
  internalNotes?: string;
  dueAt?: Date | null;
  dueRemindedAt?: Date | null;
  replyingUserId?: string | null;
  replyingUserName?: string | null;
  replyingAt?: Date | null;
  unreadCount: number;
  /** When the oldest unanswered customer message must be answered by (reply-time target). */
  slaDueAt?: Date | null;
  slaBreachedAt?: Date | null;
  lastRespondedAt?: Date | null;
  awayRepliedAt?: Date | null;
  metadata?: Record<string, unknown>;
}

export interface SocialMessage extends WorkspaceDocument {
  conversationId: string;
  provider: SocialProviderType;
  providerMessageId: string;
  direction: 'incoming' | 'outgoing';
  author: {
    id: string;
    name: string;
    handle?: string;
    avatarUrl?: string;
    isAgent: boolean;
  };
  content: string;
  isInternalNote: boolean;
  attachments?: Array<{
    type: 'image' | 'video' | 'file';
    url: string;
  }>;
  sentAt: Date;
  deliveryStatus: 'queued' | 'sent' | 'delivered' | 'failed';
}

export interface CannedReply extends WorkspaceDocument {
  shortcut: string;
  title: string;
  content: string;
  createdBy: string;
}

// ============================================================================
// PHASE 7: SOCIAL LISTENING & MONITORING
// ============================================================================

export type SentimentType = 'positive' | 'neutral' | 'negative' | 'mixed' | 'unknown';

export interface ListeningQuery extends WorkspaceDocument {
  name: string;
  description?: string;
  keywords: string[];
  excludedKeywords: string[];
  matchTypes: ('keyword' | 'hashtag' | 'mention')[];
  languages: string[];
  providers: SocialProviderType[];
  enabled: boolean;
  note?: string | null;
  lastIngestedAt?: Date | null;
  createdBy: string;
}

export interface ListeningMatch extends WorkspaceDocument {
  queryId: string;
  provider: SocialProviderType;
  providerPostId: string;
  author: {
    name: string;
    handle: string;
    avatarUrl?: string;
    followersCount?: number;
    isVerified?: boolean;
  };
  content: string;
  url?: string;
  sentiment: SentimentType;
  sentimentScore: number;
  matchedKeywords: string[];
  engagement: {
    likes?: number;
    shares?: number;
    replies?: number;
  };
  publishedAt: Date;
}

export interface ListeningAlertRule extends WorkspaceDocument {
  queryId: string;
  name: string;
  thresholdType: 'volume_spike' | 'negative_sentiment_spike' | 'influencer_mention' | 'relative_spike';
  thresholdValue: number;
  evaluationWindowMinutes: number;
  channels: ('email' | 'in_app' | 'webhook')[];
  enabled: boolean;
  lastTriggeredAt?: Date | null;
}

// ============================================================================
// PHASE 7: NOTIFICATIONS
// ============================================================================

export type NotificationCategory =
  | 'approval'
  | 'publication'
  | 'social'
  | 'team'
  | 'system'
  | 'security'
  | 'engagement'
  | 'listening'
  | 'automation'
  | 'report'
  | 'inbox'
  | 'billing';

export interface Notification extends TenantDocument {
  userId: string;
  category: NotificationCategory;
  title: string;
  message: string;
  read: boolean;
  deepLink?: string;
  metadata?: Record<string, unknown>;
}

export interface NotificationPreferences extends TenantDocument {
  userId: string;
  emailNotifications: boolean;
  inAppNotifications: boolean;
  categories: Record<NotificationCategory, boolean>;
}

// ============================================================================
// PHASE 7: REPORTING & BUSINESS INTELLIGENCE
// ============================================================================

export type ReportBlockType = 'metric' | 'chart' | 'table' | 'text';

export interface ReportBlockConfig {
  id: string;
  type: ReportBlockType;
  title: string;
  config: Record<string, unknown>;
}

export interface ReportSectionConfig {
  id: string;
  title: string;
  description?: string;
  blocks: ReportBlockConfig[];
}

export interface Report extends WorkspaceDocument {
  title: string;
  description?: string;
  templateType: 'executive' | 'monthly' | 'content' | 'engagement' | 'campaign' | 'custom';
  dateRange: string;
  campaignId?: string | null;
  sections: ReportSectionConfig[];
  createdBy: string;
}

export interface ReportSchedule extends WorkspaceDocument {
  reportId: string;
  frequency: 'daily' | 'weekly' | 'monthly';
  time: string;
  dayOfWeek?: number;
  dayOfMonth?: number;
  recipients: string[];
  format: 'pdf' | 'csv' | 'json';
  enabled: boolean;
  lastRunAt?: Date | null;
}

// ============================================================================
// PHASE 7: AUTOMATION & WORKFLOW ENGINE
// ============================================================================

export type AutomationTriggerType =
  | 'publication.completed'
  | 'publication.failed'
  | 'approval.approved'
  | 'approval.rejected'
  | 'inbox.message_received'
  | 'listening.alert_triggered'
  | 'social.account_expired';

export interface AutomationCondition {
  id: string;
  field: string;
  operator: 'equals' | 'contains' | 'greater_than' | 'less_than' | 'matches_sentiment' | 'matches_intent';
  value: string | number;
}

export interface AutomationAction {
  id: string;
  type: 'send_notification' | 'assign_conversation' | 'change_priority' | 'add_tag' | 'call_webhook' | 'send_reply' | 'assign_round_robin' | 'ai_answer';
  config: Record<string, unknown>;
}

export interface AutomationRule extends WorkspaceDocument {
  name: string;
  description?: string;
  enabled: boolean;
  trigger: {
    type: AutomationTriggerType;
    config?: Record<string, unknown>;
  };
  conditions: AutomationCondition[];
  actions: AutomationAction[];
  stats: {
    runsCount: number;
    successRate: number;
    lastRunAt?: Date | null;
  };
  createdBy: string;
}

export interface AutomationRun extends WorkspaceDocument {
  automationRuleId: string;
  triggerEvent: string;
  status: 'succeeded' | 'failed' | 'running';
  stepsExecuted: number;
  totalSteps: number;
  durationMs: number;
  error?: string | null;
}

// ============================================================================
// PHASE 7: AI INFRASTRUCTURE
// ============================================================================

export interface AiUsageRecord extends TenantDocument {
  userId: string;
  /** Correlates the usage row with the request that produced it. */
  requestId?: string;
  feature: 'generate' | 'rewrite' | 'summarize' | 'hashtags' | 'sentiment' | 'image';
  provider: string;
  model: string;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  estimatedCostUsd: number;
  status: 'success' | 'failed';
}

// ============================================================================
// PHASE 7: INTEGRATIONS PLATFORM
// ============================================================================

export type IntegrationCategory = 'crm' | 'analytics' | 'messaging' | 'storage' | 'ai';

export interface IntegrationConnection extends WorkspaceDocument {
  integrationId: string; // e.g. 'slack', 'hubspot', 'canva', 'zapier'
  name: string;
  category: IntegrationCategory;
  enabled: boolean;
  config?: Record<string, unknown>;
  credentialsEncrypted?: string;
}

// ============================================================================
// PHASE 7: DEVELOPER PLATFORM (API KEYS & WEBHOOKS)
// ============================================================================

export interface ApiKeyDocument extends TenantDocument {
  name: string;
  keyPrefix: string;
  hashedSecret: string;
  scopes: string[];
  lastUsedAt: Date | null;
  expiresAt: Date | null;
  revokedAt: Date | null;
  createdBy: string;
}

export interface WebhookEndpointDocument extends TenantDocument {
  url: string;
  description?: string;
  subscribedEvents: string[];
  secretEncrypted: string;
  enabled: boolean;
  failureCount: number;
}

export interface WebhookDeliveryDocument extends TenantDocument {
  endpointId: string;
  eventId: string;
  eventType: string;
  payload: Record<string, unknown>;
  attemptNumber: number;
  statusCode?: number;
  responseBody?: string;
  error?: string;
  status: 'success' | 'failed' | 'retrying';
  nextRetryAt?: Date | null;
}

// ============================================================================
// PHASE 7: ENTERPRISE AUDIT LOGGING
// ============================================================================

export interface AuditLogDocument extends TenantDocument {
  actor: {
    id: string;
    name: string;
    email: string;
    ipAddress?: string;
    userAgent?: string;
  };
  action: string;
  resourceType: string;
  resourceId: string;
  requestId?: string;
  before?: Record<string, unknown>;
  after?: Record<string, unknown>;
  metadata?: Record<string, unknown>;
}

// ============================================================================
// PHASE 7: BILLING & QUOTA FOUNDATIONS
// ============================================================================

export interface SubscriptionDocument extends TenantDocument {
  planId: string;
  planName: string;
  status: 'active' | 'trialing' | 'past_due' | 'canceled';
  currentPeriodStart: Date;
  currentPeriodEnd: Date;
  cancelAtPeriodEnd: boolean;
  priceMonthly: number;
  provider?: 'stripe' | 'razorpay' | 'paypal';
  currency?: string;
  countryCode?: string;
  gatewaySubscriptionId?: string;
  gatewayCustomerId?: string;
}

export interface QuotaUsageDocument extends TenantDocument {
  periodMonth: string; // YYYY-MM
  aiCreditsUsed: number;
  aiCreditsLimit: number;
  storageUsedBytes: number;
  storageLimitBytes: number;
  monthlyPublicationsDispatched: number;
  monthlyPublicationsLimit: number;
}

