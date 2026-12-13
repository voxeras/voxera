import jwt from 'jsonwebtoken';
import { IntegrationModel } from '@voxera/db/models/integration.model';
import { SocialConversationModel } from '@voxera/db/models/social-conversation.model';
import { SocialMessageModel } from '@voxera/db/models/social-message.model';
import { encryptionService } from '../../common/services/encryption.service';
import { BadRequestError, NotFoundError } from '../../common/errors';
import { config } from '../../config/index';
import { decryptIntegrationSecret } from '../integrations/integrations.service';
import crypto from 'crypto';
import { ZendeskClient, parseZendeskCredentials, verifyZendeskSignature } from './zendesk.client';
import { FreshdeskClient, FRESHDESK_RESOLVED, FRESHDESK_STATUS, parseFreshdeskCredentials } from './freshdesk.client';
import { HubSpotClient } from './hubspot.client';
import { logger } from '../../common/utils/logger';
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

  private async saveLink(conversation: { _id: unknown; metadata?: Record<string, unknown> }, key: 'zendesk' | 'salesforce' | 'freshdesk' | 'hubspot', value: Record<string, unknown>) {
    const crm = { ...(((conversation.metadata || {}) as Record<string, any>).crm || {}), [key]: value };
    await SocialConversationModel.updateOne({ _id: String(conversation._id) }, { $set: { 'metadata.crm': crm } });
    return crm;
  }

  /** What's connected, and what this conversation is already linked to. */
  async status(organizationId: string, workspaceId: string, conversationId: string) {
    const conversation = await SocialConversationModel.findOne({ _id: conversationId, organizationId, workspaceId, deletedAt: null }).lean();
    if (!conversation) throw new NotFoundError('Conversation not found');
    const [zendesk, salesforce, freshdesk, hubspot] = await Promise.all([
      this.connection(organizationId, workspaceId, 'int-zendesk'),
      this.connection(organizationId, workspaceId, 'int-salesforce'),
      this.connection(organizationId, workspaceId, 'int-freshdesk'),
      this.connection(organizationId, workspaceId, 'int-hubspot'),
    ]);
    const links = ((conversation.metadata || {}) as Record<string, any>).crm || {};
    let zendeskTicket = links.zendesk || null;
    // With two-way sync on, Zendesk pushes status changes to us; otherwise read it live.
    const zendeskSynced = Boolean((zendesk?.config as Record<string, any> | undefined)?.zendeskSync?.webhookId);
    if (zendesk && zendeskTicket?.ticketId && !zendeskSynced) {
      try {
        const t = await new ZendeskClient(parseZendeskCredentials(decryptIntegrationSecret(zendesk.credentialsEncrypted!))).getTicket(zendeskTicket.ticketId);
        zendeskTicket = { ...zendeskTicket, status: t.status, updatedAt: t.updated_at };
      } catch {
        zendeskTicket = { ...zendeskTicket, status: 'unknown' };
      }
    }
    let freshdeskTicket = links.freshdesk || null;
    if (freshdesk && freshdeskTicket?.ticketId) {
      try {
        const t = await new FreshdeskClient(parseFreshdeskCredentials(decryptIntegrationSecret(freshdesk.credentialsEncrypted!))).getTicket(freshdeskTicket.ticketId);
        freshdeskTicket = { ...freshdeskTicket, status: FRESHDESK_STATUS[t.status] || 'unknown', updatedAt: t.updated_at };
      } catch {
        freshdeskTicket = { ...freshdeskTicket, status: 'unknown' };
      }
    }
    return {
      zendesk: { connected: !!zendesk, twoWaySync: zendeskSynced, ticket: zendeskTicket },
      freshdesk: { connected: !!freshdesk, ticket: freshdeskTicket },
      salesforce: { connected: !!salesforce, lead: links.salesforce || null },
      hubspot: { connected: !!hubspot, deal: links.hubspot || null },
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

  // ---- Freshdesk ----

  async createFreshdeskTicket(organizationId: string, workspaceId: string, conversationId: string, input: { subject?: string; priority?: string }) {
    const c = await this.connection(organizationId, workspaceId, 'int-freshdesk');
    if (!c) throw new BadRequestError('Connect Freshdesk in Integrations first.');
    const { conversation, transcript } = await this.conversationWithTranscript(organizationId, workspaceId, conversationId);
    const existing = ((conversation.metadata || {}) as Record<string, any>).crm?.freshdesk;
    if (existing?.ticketId) throw new BadRequestError(`This conversation already has Freshdesk ticket #${existing.ticketId}.`);
    const client = new FreshdeskClient(parseFreshdeskCredentials(decryptIntegrationSecret(c.credentialsEncrypted!)));
    const priorities: Record<string, number> = { low: 1, normal: 2, high: 3, urgent: 4 };
    const ticket = await client.createTicket({
      subject: input.subject?.trim() || `${conversation.provider}: ${conversation.customer?.name || 'Customer'} — ${String(conversation.lastMessageText || '').slice(0, 60)}`,
      description: transcript,
      name: conversation.customer?.name || 'Social customer',
      email: conversation.customer?.email || undefined,
      externalRequesterId: `voxera:${conversation.provider}:${conversation.customer?.id || conversationId}`,
      tags: ['voxera', `voxera_${conversation.provider}`],
      priority: priorities[input.priority || 'normal'],
    });
    const link = { ticketId: ticket.id, url: client.ticketUrl(ticket.id), status: FRESHDESK_STATUS[ticket.status] || 'open', createdAt: new Date().toISOString() };
    await this.saveLink(conversation, 'freshdesk', link);
    return link;
  }

  // ---- HubSpot deals and timeline ----

  private async hubspotClient(organizationId: string, workspaceId: string) {
    const c = await this.connection(organizationId, workspaceId, 'int-hubspot');
    if (!c) throw new BadRequestError('Connect HubSpot in Integrations first.');
    return new HubSpotClient(decryptIntegrationSecret(c.credentialsEncrypted!));
  }

  /** Finds or creates the contact, creates a deal on it, and puts the transcript on the timeline. */
  async createHubSpotDeal(organizationId: string, workspaceId: string, conversationId: string, input: { name?: string; amount?: number; email?: string }) {
    const { conversation, transcript } = await this.conversationWithTranscript(organizationId, workspaceId, conversationId);
    const existing = ((conversation.metadata || {}) as Record<string, any>).crm?.hubspot;
    if (existing?.dealId) throw new BadRequestError('This conversation already has a HubSpot deal. Log the conversation to its timeline instead.');
    const client = await this.hubspotClient(organizationId, workspaceId);
    const fullName = (conversation.customer?.name || '').trim();
    const [first, ...rest] = fullName.split(/\s+/);
    const contactId = await client.findOrCreateContact({
      email: input.email || conversation.customer?.email || undefined,
      firstName: first || conversation.customer?.handle || 'Social',
      lastName: rest.join(' ') || undefined,
    });
    const dealId = await client.createDeal({
      name: input.name?.trim() || `${conversation.customer?.name || conversation.customer?.handle || 'Social lead'} (${conversation.provider})`,
      contactId,
      description: transcript,
      amount: input.amount,
    });
    await client.createNote({ body: transcript, contactId, dealId });
    const portalId = await client.portalId().catch(() => null);
    const now = new Date().toISOString();
    const link = {
      dealId,
      contactId,
      url: portalId ? client.recordUrl(portalId, 'deal', dealId) : null,
      createdAt: now,
      lastNoteAt: now,
    };
    await this.saveLink(conversation, 'hubspot', link);
    return link;
  }

  async logHubSpotNote(organizationId: string, workspaceId: string, conversationId: string, note?: string) {
    const { conversation, transcript } = await this.conversationWithTranscript(organizationId, workspaceId, conversationId);
    const existing = ((conversation.metadata || {}) as Record<string, any>).crm?.hubspot;
    if (!existing?.contactId) throw new BadRequestError('Create a HubSpot deal for this conversation first.');
    const client = await this.hubspotClient(organizationId, workspaceId);
    const noteId = await client.createNote({ body: note?.trim() ? `${note.trim()}\n\n${transcript}` : transcript, contactId: existing.contactId, dealId: existing.dealId });
    const link = { ...existing, lastNoteAt: new Date().toISOString() };
    await this.saveLink(conversation, 'hubspot', link);
    return { noteId, ...link };
  }

  // ---- Zendesk two-way sync ----

  /** Public HTTPS address Zendesk can reach, or null on a local server. */
  private publicApiUrl() {
    const api = (process.env.API_URL || process.env.RENDER_EXTERNAL_URL || '').replace(/\/+$/, '');
    return /^https:\/\//.test(api) && !/localhost|127\.0\.0\.1/.test(api) ? api : null;
  }

  /** Creates the webhook and trigger in Zendesk. Re-running replaces the old pair. */
  async enableZendeskSync(organizationId: string, workspaceId: string) {
    const c = await this.connection(organizationId, workspaceId, 'int-zendesk');
    if (!c) throw new BadRequestError('Connect Zendesk in Integrations first.');
    const api = this.publicApiUrl();
    if (!api) throw new BadRequestError('Two-way sync needs a public HTTPS API address (API_URL) that Zendesk can reach.');
    const client = new ZendeskClient(parseZendeskCredentials(decryptIntegrationSecret(c.credentialsEncrypted!)));
    const previous = ((c.config || {}) as Record<string, any>).zendeskSync;
    if (previous?.webhookId) await client.removeSync(previous.webhookId, previous.triggerId);
    const sync = await client.setupSync(`${api}/api/v1/crm/zendesk/webhook/${c._id}`);
    const stored = {
      webhookId: sync.webhookId,
      triggerId: sync.triggerId,
      secretEncrypted: JSON.stringify(encryptionService.encrypt(sync.signingSecret)),
      enabledAt: new Date().toISOString(),
    };
    await IntegrationModel.updateOne({ _id: c._id }, { $set: { 'config.zendeskSync': stored } });
    return { enabled: true, enabledAt: stored.enabledAt };
  }

  async disableZendeskSync(organizationId: string, workspaceId: string) {
    const c = await this.connection(organizationId, workspaceId, 'int-zendesk');
    if (!c) return { enabled: false };
    const previous = ((c.config || {}) as Record<string, any>).zendeskSync;
    if (previous?.webhookId) {
      const client = new ZendeskClient(parseZendeskCredentials(decryptIntegrationSecret(c.credentialsEncrypted!)));
      await client.removeSync(previous.webhookId, previous.triggerId);
    }
    await IntegrationModel.updateOne({ _id: c._id }, { $unset: { 'config.zendeskSync': '' } });
    return { enabled: false };
  }

  /**
   * Zendesk calls this when a Voxera ticket changes. We check the signature, update the status on
   * the conversation, and add new public replies as internal notes so the social team sees them.
   */
  async handleZendeskWebhook(connectionId: string, headers: { signature?: string; timestamp?: string }, rawBody: Buffer | string | undefined, body: Record<string, unknown>) {
    const c = await IntegrationModel.findOne({ _id: connectionId, integrationId: 'int-zendesk', deletedAt: null }).catch(() => null);
    const sync = ((c?.config || {}) as Record<string, any>).zendeskSync;
    if (!c || !sync?.secretEncrypted) return { accepted: false, reason: 'unknown' as const };
    const secret = decryptIntegrationSecret(sync.secretEncrypted);
    if (!verifyZendeskSignature(secret, headers.timestamp, rawBody, headers.signature)) return { accepted: false, reason: 'signature' as const };
    // Reject replays older than 10 minutes.
    const ts = Date.parse(String(headers.timestamp));
    if (Number.isFinite(ts) && Math.abs(Date.now() - ts) > 10 * 60_000) return { accepted: false, reason: 'stale' as const };

    const externalId = String(body.external_id || '');
    const conversationId = externalId.startsWith('voxera:') ? externalId.slice('voxera:'.length) : '';
    if (!conversationId) return { accepted: true, updated: false };
    const conversation = await SocialConversationModel.findOne({ _id: conversationId, organizationId: c.organizationId, workspaceId: c.workspaceId, deletedAt: null }).catch(() => null);
    const link = ((conversation?.metadata || {}) as Record<string, any>).crm?.zendesk;
    if (!conversation || !link?.ticketId || String(link.ticketId) !== String(body.ticket_id)) return { accepted: true, updated: false };

    const status = String(body.status || '').trim().toLowerCase().replace(/\s+/g, '_');
    const comment = String(body.comment || '').trim();
    const commentHash = comment ? crypto.createHash('sha256').update(comment).digest('hex').slice(0, 16) : null;
    const isNewComment = Boolean(commentHash && commentHash !== link.lastCommentHash && !comment.includes('[Voxera]'));
    const next = { ...link, ...(status ? { status: status === 'on-hold' || status === 'on_hold' ? 'hold' : status } : {}), updatedAt: new Date().toISOString(), ...(isNewComment ? { lastCommentHash: commentHash } : {}) };
    await this.saveLink(conversation, 'zendesk', next);
    if (isNewComment) {
      await SocialMessageModel.updateOne(
        { organizationId: c.organizationId, provider: conversation.provider, providerMessageId: `zendesk:${link.ticketId}:${commentHash}` },
        {
          $setOnInsert: {
            workspaceId: c.workspaceId,
            conversationId,
            direction: 'outgoing',
            author: { id: 'zendesk', name: 'Zendesk', isAgent: true },
            content: `Zendesk ticket #${link.ticketId}:\n${comment.slice(0, 4000)}`,
            isInternalNote: true,
            sentAt: new Date(),
            deliveryStatus: 'delivered',
          },
        },
        { upsert: true }
      );
    }
    return { accepted: true, updated: true };
  }

  /** When a conversation is resolved in Voxera, solve its linked helpdesk tickets too. */
  async onConversationResolved(organizationId: string, workspaceId: string, conversationId: string) {
    const conversation = await SocialConversationModel.findOne({ _id: conversationId, organizationId, workspaceId, deletedAt: null }).lean();
    const links = ((conversation?.metadata || {}) as Record<string, any>).crm || {};
    const tasks: Promise<unknown>[] = [];
    if (links.zendesk?.ticketId && !['solved', 'closed'].includes(links.zendesk.status)) {
      tasks.push(
        (async () => {
          const c = await this.connection(organizationId, workspaceId, 'int-zendesk');
          if (!c) return;
          await new ZendeskClient(parseZendeskCredentials(decryptIntegrationSecret(c.credentialsEncrypted!))).updateTicket(links.zendesk.ticketId, {
            status: 'solved',
            privateComment: '[Voxera] The social conversation was resolved in Voxera.',
          });
          await SocialConversationModel.updateOne({ _id: conversationId }, { $set: { 'metadata.crm.zendesk.status': 'solved' } });
        })()
      );
    }
    if (links.freshdesk?.ticketId && !['resolved', 'closed'].includes(links.freshdesk.status)) {
      tasks.push(
        (async () => {
          const c = await this.connection(organizationId, workspaceId, 'int-freshdesk');
          if (!c) return;
          const client = new FreshdeskClient(parseFreshdeskCredentials(decryptIntegrationSecret(c.credentialsEncrypted!)));
          await client.addNote(links.freshdesk.ticketId, '[Voxera] The social conversation was resolved in Voxera.');
          await client.setStatus(links.freshdesk.ticketId, FRESHDESK_RESOLVED);
          await SocialConversationModel.updateOne({ _id: conversationId }, { $set: { 'metadata.crm.freshdesk.status': 'resolved' } });
        })()
      );
    }
    const results = await Promise.allSettled(tasks);
    for (const r of results) {
      if (r.status === 'rejected') logger.warn({ err: r.reason, conversationId }, 'Could not solve the linked helpdesk ticket');
    }
    return { solved: results.filter((r) => r.status === 'fulfilled').length };
  }
}


export const crmService = new CrmService();