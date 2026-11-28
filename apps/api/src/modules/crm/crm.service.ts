import jwt from 'jsonwebtoken';
import { IntegrationModel } from '@voxera/db/models/integration.model';
import { SocialConversationModel } from '@voxera/db/models/social-conversation.model';
import { SocialMessageModel } from '@voxera/db/models/social-message.model';
import { encryptionService } from '../../common/services/encryption.service';
import { BadRequestError, NotFoundError } from '../../common/errors';
import { config } from '../../config/index';
import { decryptIntegrationSecret } from '../integrations/integrations.service';
import { ZendeskClient, parseZendeskCredentials } from './zendesk.client';
import { SalesforceClient, salesforceAuthorizeUrl, salesforceExchangeCode, type SalesforceOAuthConfig, type SalesforceTokens } from './salesforce.client';

export function salesforceConfig(): SalesforceOAuthConfig | null {
  const clientId = process.env.SALESFORCE_CLIENT_ID;
  const clientSecret = process.env.SALESFORCE_CLIENT_SECRET;
  if (!clientId || !clientSecret) return null;
  const api = (process.env.API_URL || `http://localhost:${config.port}`).replace(/\/+$/, '');
  return {
    clientId,
    clientSecret,
    // https://test.salesforce.com for sandboxes.
    loginUrl: process.env.SALESFORCE_LOGIN_URL || 'https://login.salesforce.com',
    redirectUri: process.env.SALESFORCE_REDIRECT_URI || `${api}/api/v1/crm/salesforce/callback`,
  };
}

/** A readable transcript of the last messages, oldest first, for tickets and CRM records. */
export function buildTranscript(
  conversation: { provider: string; customer?: { name?: string; handle?: string } },
  messages: Array<{ direction: string; author?: { name?: string }; content: string; sentAt?: Date | string }>,
  appUrl: string,
  conversationId: string
) {
  const lines = messages.map((m) => {
    const who = m.direction === 'incoming' ? m.author?.name || conversation.customer?.name || 'Customer' : `${m.author?.name || 'Team'} (brand)`;
    const when = m.sentAt ? new Date(m.sentAt).toISOString().replace('T', ' ').slice(0, 16) : '';
    return `[${when}] ${who}: ${m.content}`;
  });
  return [
    `${conversation.provider} conversation with ${conversation.customer?.name || 'a customer'}${conversation.customer?.handle ? ` (${conversation.customer.handle})` : ''}`,
    '',
    ...lines,
    '',
    `Open in Voxera: ${appUrl}/inbox/${conversationId}`,
  ].join('\n');
}

const STATE_AUDIENCE = 'voxera-salesforce-oauth';

export class CrmService {
  private async connection(organizationId: string, workspaceId: string, integrationId: string) {
    const c = await IntegrationModel.findOne({ organizationId, workspaceId, integrationId, enabled: true, deletedAt: null, credentialsEncrypted: { $nin: [null, ''] } });
    if (!c?.credentialsEncrypted) return null;
    return c;
  }

  private async conversationWithTranscript(organizationId: string, workspaceId: string, conversationId: string) {
    const conversation = await SocialConversationModel.findOne({ _id: conversationId, organizationId, workspaceId, deletedAt: null });
    if (!conversation) throw new NotFoundError('Conversation not found');
    const messages = await SocialMessageModel.find({ organizationId, conversationId, deletedAt: null, isInternalNote: false }).sort({ sentAt: -1 }).limit(30).lean();
    const transcript = buildTranscript(conversation, messages.reverse() as never, config.appUrl, conversationId);
    return { conversation, transcript };
  }

  private async saveLink(conversation: { _id: unknown; metadata?: Record<string, unknown> }, key: 'zendesk' | 'salesforce', value: Record<string, unknown>) {
    const crm = { ...(((conversation.metadata || {}) as Record<string, any>).crm || {}), [key]: value };
    await SocialConversationModel.updateOne({ _id: conversation._id }, { $set: { 'metadata.crm': crm } });
    return crm;
  }

  /** What's connected, and what this conversation is already linked to. */
  async status(organizationId: string, workspaceId: string, conversationId: string) {
    const conversation = await SocialConversationModel.findOne({ _id: conversationId, organizationId, workspaceId, deletedAt: null }).lean();
    if (!conversation) throw new NotFoundError('Conversation not found');
    const [zendesk, salesforce] = await Promise.all([
      this.connection(organizationId, workspaceId, 'int-zendesk'),
      this.connection(organizationId, workspaceId, 'int-salesforce'),
    ]);
    const links = ((conversation.metadata || {}) as Record<string, any>).crm || {};
    let zendeskTicket = links.zendesk || null;
    if (zendesk && zendeskTicket?.ticketId) {
      // Read the live status so the inbox reflects what the support team did in Zendesk.
      try {
        const t = await new ZendeskClient(parseZendeskCredentials(decryptIntegrationSecret(zendesk.credentialsEncrypted!))).getTicket(zendeskTicket.ticketId);
        zendeskTicket = { ...zendeskTicket, status: t.status, updatedAt: t.updated_at };
      } catch {
        zendeskTicket = { ...zendeskTicket, status: 'unknown' };
      }
    }
    return {
      zendesk: { connected: !!zendesk, ticket: zendeskTicket },
      salesforce: { connected: !!salesforce, lead: links.salesforce || null },
    };
  }

  async createZendeskTicket(organizationId: string, workspaceId: string, conversationId: string, input: { subject?: string; priority?: string }) {
    const c = await this.connection(organizationId, workspaceId, 'int-zendesk');
    if (!c) throw new BadRequestError('Connect Zendesk in Integrations first.');
    const { conversation, transcript } = await this.conversationWithTranscript(organizationId, workspaceId, conversationId);
    const existing = ((conversation.metadata || {}) as Record<string, any>).crm?.zendesk;
    if (existing?.ticketId) throw new BadRequestError(`This conversation already has Zendesk ticket #${existing.ticketId}.`);
    const client = new ZendeskClient(parseZendeskCredentials(decryptIntegrationSecret(c.credentialsEncrypted!)));
    const ticket = await client.createTicket({
      subject: input.subject?.trim() || `${conversation.provider}: ${conversation.customer?.name || 'Customer'} — ${String(conversation.lastMessageText || '').slice(0, 60)}`,
      body: transcript,
      requesterName: conversation.customer?.name || 'Social customer',
      requesterEmail: conversation.customer?.email || undefined,
      tags: ['voxera', `voxera_${conversation.provider}`],
      externalId: `voxera:${conversationId}`,
      priority: input.priority,
    });
    const link = { ticketId: ticket.id, url: client.ticketUrl(ticket.id), status: ticket.status, createdAt: new Date().toISOString() };
    await this.saveLink(conversation, 'zendesk', link);
    return link;
  }

  // ---- Salesforce ----

  salesforceConnectUrl(organizationId: string, workspaceId: string, userId: string) {
    const cfg = salesforceConfig();
    if (!cfg) throw new BadRequestError('Salesforce isn’t set up on this Voxera server yet (SALESFORCE_CLIENT_ID / SALESFORCE_CLIENT_SECRET).');
    const state = jwt.sign({ organizationId, workspaceId, userId }, config.jwtSecret, { audience: STATE_AUDIENCE, expiresIn: '10m' });
    return { url: salesforceAuthorizeUrl(cfg, state) };
  }

  /** OAuth callback: verify our signed state, swap the code for tokens, store them encrypted. */
  async completeSalesforceConnect(code: string, state: string) {
    const cfg = salesforceConfig();
    if (!cfg) throw new BadRequestError('Salesforce isn’t set up on this server.');
    let ctx: { organizationId: string; workspaceId: string };
    try {
      ctx = jwt.verify(state, config.jwtSecret, { audience: STATE_AUDIENCE }) as typeof ctx;
    } catch {
      throw new BadRequestError('This Salesforce sign-in link expired. Start again from Integrations.');
    }
    const tokens = await salesforceExchangeCode(cfg, code);
    await this.storeSalesforceTokens(ctx.organizationId, ctx.workspaceId, tokens);
    return ctx;
  }

  private async storeSalesforceTokens(organizationId: string, workspaceId: string, tokens: SalesforceTokens) {
    await IntegrationModel.findOneAndUpdate(
      { organizationId, workspaceId, integrationId: 'int-salesforce' },
      {
        $set: {
          name: 'Salesforce',
          category: 'crm',
          enabled: true,
          deletedAt: null,
          credentialsEncrypted: JSON.stringify(encryptionService.encrypt(JSON.stringify(tokens))),
          'config.destinationKind': 'oauth',
          'config.instanceUrl': tokens.instanceUrl,
        },
      },
      { upsert: true }
    );
  }

  private async salesforceClient(organizationId: string, workspaceId: string) {
    const cfg = salesforceConfig();
    const c = await this.connection(organizationId, workspaceId, 'int-salesforce');
    if (!cfg || !c) throw new BadRequestError('Connect Salesforce in Integrations first.');
    const tokens = JSON.parse(decryptIntegrationSecret(c.credentialsEncrypted!)) as SalesforceTokens;
    return new SalesforceClient(tokens, cfg, (next) => this.storeSalesforceTokens(organizationId, workspaceId, next));
  }

  async createSalesforceLead(organizationId: string, workspaceId: string, conversationId: string, input: { lastName?: string; firstName?: string; company?: string; email?: string }) {
    const { conversation, transcript } = await this.conversationWithTranscript(organizationId, workspaceId, conversationId);
    const existing = ((conversation.metadata || {}) as Record<string, any>).crm?.salesforce;
    if (existing?.leadId) throw new BadRequestError('This conversation is already linked to a Salesforce lead. Log an activity instead.');
    const client = await this.salesforceClient(organizationId, workspaceId);
    const name = (conversation.customer?.name || '').trim();
    const [first, ...rest] = name.split(/\s+/);
    const leadId = await client.createLead({
      firstName: input.firstName ?? (rest.length ? first : undefined),
      lastName: input.lastName?.trim() || (rest.length ? rest.join(' ') : first) || conversation.customer?.handle || 'Social contact',
      // Company is required by Salesforce; use the social handle when we don't know it.
      company: input.company?.trim() || `${conversation.provider} — ${conversation.customer?.handle || 'unknown'}`,
      email: input.email || conversation.customer?.email || undefined,
      description: transcript,
      leadSource: `Social (${conversation.provider})`,
    });
    const link = { leadId, url: client.recordUrl(leadId), createdAt: new Date().toISOString(), lastActivityAt: null as string | null };
    await this.saveLink(conversation, 'salesforce', link);
    return link;
  }

  async logSalesforceActivity(organizationId: string, workspaceId: string, conversationId: string, note?: string) {
    const { conversation, transcript } = await this.conversationWithTranscript(organizationId, workspaceId, conversationId);
    const existing = ((conversation.metadata || {}) as Record<string, any>).crm?.salesforce;
    if (!existing?.leadId) throw new BadRequestError('Create a Salesforce lead for this conversation first.');
    const client = await this.salesforceClient(organizationId, workspaceId);
    const taskId = await client.logActivity({
      whoId: existing.leadId,
      subject: `${conversation.provider} conversation`,
      description: note?.trim() ? `${note.trim()}\n\n${transcript}` : transcript,
    });
    const link = { ...existing, lastActivityAt: new Date().toISOString() };
    await this.saveLink(conversation, 'salesforce', link);
    return { taskId, ...link };
  }
}

export const crmService = new CrmService();
