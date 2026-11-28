import { Router, Request, Response } from 'express';
import { formatPrometheusMetrics, defaultMetricsRegistry } from '@voxera/observability';
import { config } from '../config';

import healthRoutes from '../modules/health/health.routes';
import authRoutes from '../modules/auth/auth.routes';
import organizationRoutes from '../modules/organizations/organization.routes';
import invitationRoutes from '../modules/organizations/invitation.routes';
import workspaceRoutes from '../modules/workspaces/workspace.routes';
import { socialRoutes } from '../modules/social/social.routes';
import { youtubeRoutes } from '../modules/youtube/youtube.routes';
import { tiktokRoutes } from '../modules/tiktok/tiktok.routes';
import { reviewRoutes } from '../modules/reviews/review.routes';
import { crmRoutes } from '../modules/crm/crm.routes';
import { statusRoutes } from '../modules/status/status.routes';
import { inboxAutomationRoutes } from '../modules/inbox-automation/inbox-automation.routes';
import { influencerRoutes } from '../modules/influencers/influencer.routes';
import {
  facebookStudioRoutes,
  instagramStudioRoutes,
  linkedinStudioRoutes,
  pinterestStudioRoutes,
  threadsStudioRoutes,
  tiktokStudioRoutes,
  xStudioRoutes,
  blueskyStudioRoutes,
  redditStudioRoutes,
  googleBusinessStudioRoutes,
  mastodonStudioRoutes,
  whatsappStudioRoutes,
  telegramStudioRoutes,
} from '../modules/studios/studio.routes';
import { webhookRoutes } from '../modules/social/webhooks/social-webhook.routes';
import { contentRoutes } from '../modules/content/content.routes';
import campaignRoutes from '../modules/campaigns/campaign.routes';
import adsRoutes from '../modules/ads/ads.routes';
import {
  contentPublicationRoutes,
  publicationRoutes,
} from '../modules/publications/publication.routes';
import { publishingRouter } from '../modules/publishing/publishing.routes';
import { mediaRoutes } from '../modules/media/media.routes';
import {
  approvalWorkflowRoutes,
  contentApprovalRoutes,
  approvalRoutes,
} from '../modules/approvals/approval.routes';
import { linkPreviewRoutes } from '../modules/link-previews/link-preview.routes';
import linkRoutes, { bioPage, openShortLink } from '../modules/links/link.routes';

// Phase 7 Modules
import analyticsRoutes from '../modules/analytics/analytics.routes';
import inboxRoutes from '../modules/inbox/inbox.routes';
import listeningRoutes from '../modules/listening/listening.routes';
import advocacyRoutes from '../modules/advocacy/advocacy.routes';
import canvaRoutes from '../modules/canva/canva.routes';
import ideasRoutes from '../modules/ideas/ideas.routes';
import ugcRoutes from '../modules/ugc/ugc.routes';
import snapchatRoutes from '../modules/snapchat/snapchat.routes';
import notificationRoutes from '../modules/notifications/notification.routes';
import searchRoutes from '../modules/search/search.routes';
import reportsRoutes from '../modules/reports/reports.routes';
import clientLinkRoutes from '../modules/approvals/client-link.routes';
import automationsRoutes from '../modules/automations/automations.routes';
import aiRoutes from '../modules/ai/ai.routes';
import integrationsRoutes from '../modules/integrations/integrations.routes';
import botWebhooksRoutes from '../modules/integrations/bot-webhooks.routes';
import developerRoutes from '../modules/developer/developer.routes';
import auditRoutes from '../modules/audit/audit.routes';
import billingRoutes from '../modules/billing/billing.routes';
import stripeWebhookRoutes from '../modules/billing/stripe-webhook.routes';
import razorpayWebhookRoutes from '../modules/billing/razorpay-webhook.routes';

// Phase 9 Modules
import privacyRoutes from '../modules/privacy/privacy.routes';
import featureFlagRoutes from '../modules/feature-flags/feature-flag.routes';

// Phase 10 Enterprise Modules
import enterpriseSsoRoutes from '../modules/enterprise-identity/enterprise-sso.routes';
import scimRoutes from '../modules/scim/scim.routes';
import scimTokenRoutes from '../modules/scim/scim-token.routes';
import securityPolicyRoutes from '../modules/security-policies/security-policy.routes';
import governanceRoutes from '../modules/governance/governance.routes';
import extendedAnalyticsRoutes from '../modules/analytics/extended-analytics.routes';

import internalRoutes from '../modules/internal/internal.routes';
import metaComplianceRoutes from '../modules/meta-compliance/meta-compliance.routes';

const router: Router = Router();

// Prometheus Metrics Endpoint
router.get('/metrics', (_req: Request, res: Response) => {
  res.setHeader('Content-Type', 'text/plain; version=0.0.4; charset=utf-8');
  res.send(formatPrometheusMetrics(defaultMetricsRegistry));
});

// SCIM 2.0 Standard Provisioning Protocol
router.use('/scim/v2/Users', scimRoutes);

// Health routes
router.use('/health', healthRoutes);

// Internal worker endpoints (secret header, no user JWT)
router.use('/api/v1/internal', internalRoutes);
router.use('/api/v1/meta', metaComplianceRoutes);

// Auth routes
router.use('/api/v1/auth', authRoutes);
router.use('/auth', authRoutes);

// Web redirects for email action links if accessed directly on API domain
router.get('/invitations/:token', (req: Request, res: Response) => {
  res.redirect(`${config.appUrl}/invitations/${req.params.token}`);
});
router.get('/verify-email', (req: Request, res: Response) => {
  const token = req.query.token ? `?token=${req.query.token}` : '';
  res.redirect(`${config.appUrl}/verify-email${token}`);
});
router.get('/reset-password', (req: Request, res: Response) => {
  const token = req.query.token ? `?token=${req.query.token}` : '';
  res.redirect(`${config.appUrl}/reset-password${token}`);
});

// Organization routes
router.use('/api/v1/organizations', organizationRoutes);

// Invitation routes (standalone preview & accept)
router.use('/api/v1/invitations', invitationRoutes);

// Workspace routes
router.use('/api/v1/workspaces', workspaceRoutes);

// Social Media Integration routes
router.use('/api/v1/social', socialRoutes);
router.use('/api/v1/youtube', youtubeRoutes);
router.use('/api/v1/tiktok', tiktokRoutes);
router.use('/api/v1/reviews', reviewRoutes);
router.use('/api/v1/crm', crmRoutes);
router.use('/api/v1/status', statusRoutes);
router.use('/api/v1/inbox-automation', inboxAutomationRoutes);
router.use('/api/v1/influencers', influencerRoutes);
router.use('/api/v1/facebook', facebookStudioRoutes);
router.use('/api/v1/instagram', instagramStudioRoutes);
router.use('/api/v1/pinterest', pinterestStudioRoutes);
router.use('/api/v1/linkedin', linkedinStudioRoutes);
router.use('/api/v1/x', xStudioRoutes);
router.use('/api/v1/tiktok', tiktokStudioRoutes);
router.use('/api/v1/threads', threadsStudioRoutes);
router.use('/api/v1/bluesky', blueskyStudioRoutes);
router.use('/api/v1/reddit', redditStudioRoutes);
router.use('/api/v1/google_business', googleBusinessStudioRoutes);
router.use('/api/v1/mastodon', mastodonStudioRoutes);
router.use('/api/v1/whatsapp', whatsappStudioRoutes);
router.use('/api/v1/telegram', telegramStudioRoutes);

// Webhook routes
router.use('/api/v1/webhooks/stripe', stripeWebhookRoutes);
router.use('/api/v1/webhooks/razorpay', razorpayWebhookRoutes);
router.use('/api/v1/webhooks', webhookRoutes);

// Phase 5 Content Domain routes
router.use('/api/v1/content/:contentId/publications', contentPublicationRoutes);
router.use('/api/v1/content/:contentId/approval-requests', contentApprovalRoutes);
router.use('/api/v1/content', contentRoutes);
router.use('/api/v1/campaigns', campaignRoutes);
router.use('/api/v1/ads', adsRoutes);

// Phase 5 Publications routes
router.use('/api/v1/publications', publicationRoutes);
router.use('/api/v1/publishing', publishingRouter);

// Phase 5 Media routes
router.use('/api/v1/media', mediaRoutes);

// Phase 5 Approvals & Workflows
router.use(clientLinkRoutes);
router.use('/api/v1/approval-workflows', approvalWorkflowRoutes);
router.use('/api/v1/approval-requests', approvalRoutes);
router.use('/api/v1/approvals', approvalRoutes);

// Phase 5 Link Previews
router.use('/api/v1/link-previews', linkPreviewRoutes);
router.get('/api/v1/r/:code', openShortLink);
router.get('/api/v1/bio/:orgSlug/:workspaceSlug', bioPage);
router.use('/api/v1/links', linkRoutes);

// Phase 7 Routes
router.use('/api/v1/analytics', extendedAnalyticsRoutes);
router.use('/api/v1/analytics', analyticsRoutes);
router.use('/api/v1/inbox', inboxRoutes);
router.use('/api/v1/listening', listeningRoutes);
router.use('/api/v1/advocacy', advocacyRoutes);
router.use('/api/v1/canva', canvaRoutes);
router.use('/api/v1/ideas', ideasRoutes);
router.use('/api/v1/ugc', ugcRoutes);
router.use('/api/v1/snapchat', snapchatRoutes);
router.use('/api/v1/notifications', notificationRoutes);
router.use('/api/v1/search', searchRoutes);
router.use('/api/v1/reports', reportsRoutes);
router.use('/api/v1/automations', automationsRoutes);
router.use('/api/v1/ai', aiRoutes);
router.use('/api/v1/integrations', botWebhooksRoutes);
router.use('/api/v1/integrations', integrationsRoutes);
router.use('/api/v1/developer', developerRoutes);
router.use('/api/v1/audit', auditRoutes);
router.use('/api/v1/audit-logs', auditRoutes);
router.use('/api/v1/billing', billingRoutes);

// Phase 9 Routes
router.use('/api/v1/privacy', privacyRoutes);
router.use('/api/v1/feature-flags', featureFlagRoutes);

// Phase 10 Enterprise Routes
router.use('/api/v1/enterprise/sso', enterpriseSsoRoutes);
router.use('/api/v1/enterprise', enterpriseSsoRoutes);
router.use('/api/v1/enterprise/scim', scimTokenRoutes);
router.use('/api/v1/security-policies', securityPolicyRoutes);
router.use('/api/v1/governance', governanceRoutes);
router.use('/api/v1/compliance', governanceRoutes);
router.use('/api/v1/legal-holds', governanceRoutes);

export default router;
