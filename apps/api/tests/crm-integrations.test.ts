import jwt from 'jsonwebtoken';
import { ZendeskClient } from '../src/modules/crm/zendesk.client';
import { SalesforceClient } from '../src/modules/crm/salesforce.client';
import { buildTranscript, CrmService } from '../src/modules/crm/crm.service';
import { IntegrationModel } from '@voxera/db/models/integration.model';
import { SocialConversationModel } from '@voxera/db/models/social-conversation.model';
import { SocialMessageModel } from '@voxera/db/models/social-message.model';
import { encryptionService } from '../src/common/services/encryption.service';
import { config } from '../src/config/index';
import { mockQuery } from './setup/mock-query';

const json = (body: unknown, status = 200) => ({ ok: status < 400, status, json: async () => body });

describe('Zendesk client', () => {
  const creds = { subdomain: 'acme', email: 'agent@acme.io', token: 'tok123' };

  it('uses API-token basic auth and sends a private comment with tags', async () => {
    const fetch = jest.fn().mockResolvedValue(json({ ticket: { id: 42, status: 'new' } }));
    const client = new ZendeskClient(creds, fetch as never);
    const ticket = await client.createTicket({ subject: 'Help', body: 'transcript', requesterName: 'Ravi', tags: ['voxera'], externalId: 'voxera:c1' });
    expect(ticket.id).toBe(42);
    const [url, init] = fetch.mock.calls[0];
    expect(url).toBe('https://acme.zendesk.com/api/v2/tickets.json');
    expect(init.headers.Authorization).toBe(`Basic ${Buffer.from('agent@acme.io/token:tok123').toString('base64')}`);
    expect(JSON.parse(init.body).ticket).toMatchObject({ comment: { body: 'transcript', public: false }, tags: ['voxera'], external_id: 'voxera:c1' });
    expect(client.ticketUrl(42)).toBe('https://acme.zendesk.com/agent/tickets/42');
  });

  it('refuses end-user tokens and explains bad credentials', async () => {
    await expect(new ZendeskClient(creds, jest.fn().mockResolvedValue(json({ user: { id: 1, role: 'end-user' } })) as never).verify()).rejects.toThrow(/agent or admin/);
    await expect(new ZendeskClient(creds, jest.fn().mockResolvedValue(json({ error: 'Couldn’t authenticate you' }, 401)) as never).verify()).rejects.toThrow(/rejected the email or API token/);
  });
});

describe('Salesforce client', () => {
  const cfg = { clientId: 'id', clientSecret: 'secret', loginUrl: 'https://login.salesforce.com', redirectUri: 'https://api/cb' };

  it('refreshes an expired token once, stores the new one, and retries', async () => {
    const fetch = jest
      .fn()
      .mockResolvedValueOnce(json([{ message: 'Session expired' }], 401))
      .mockResolvedValueOnce(json({ access_token: 'fresh', instance_url: 'https://acme.my.salesforce.com' }))
      .mockResolvedValueOnce(json({ id: '00Q1', success: true }));
    const onRefresh = jest.fn();
    const client = new SalesforceClient({ accessToken: 'old', refreshToken: 'r', instanceUrl: 'https://acme.my.salesforce.com' }, cfg, onRefresh, fetch as never);
    const id = await client.createLead({ lastName: 'Kumar', company: 'Acme', description: 'hi', leadSource: 'Social' });
    expect(id).toBe('00Q1');
    expect(onRefresh).toHaveBeenCalledWith(expect.objectContaining({ accessToken: 'fresh', refreshToken: 'r' }));
    expect(fetch.mock.calls[2][1].headers.Authorization).toBe('Bearer fresh');
  });

  it('asks to reconnect when the refresh token is revoked', async () => {
    const fetch = jest.fn().mockResolvedValueOnce(json([], 401)).mockResolvedValueOnce(json({ error: 'invalid_grant' }, 400));
    const client = new SalesforceClient({ accessToken: 'a', refreshToken: 'r', instanceUrl: 'https://x' }, cfg, jest.fn(), fetch as never);
    await expect(client.logActivity({ whoId: '00Q1', subject: 's', description: 'd' })).rejects.toThrow(/Reconnect Salesforce/);
  });
});

describe('CRM from the inbox', () => {
  beforeEach(() => jest.restoreAllMocks());

  it('builds a readable transcript with a link back to Voxera', () => {
    const t = buildTranscript(
      { provider: 'instagram', customer: { name: 'Ravi', handle: '@ravi' } },
      [
        { direction: 'incoming', author: { name: 'Ravi' }, content: 'Order 123 is late', sentAt: '2026-11-27T10:00:00Z' },
        { direction: 'outgoing', author: { name: 'Asha' }, content: 'Checking now', sentAt: '2026-11-27T10:05:00Z' },
      ],
      'https://app.voxera.test',
      'conv1'
    );
    expect(t).toContain('instagram conversation with Ravi (@ravi)');
    expect(t).toContain('[2026-11-27 10:00] Ravi: Order 123 is late');
    expect(t).toContain('Asha (brand): Checking now');
    expect(t).toContain('https://app.voxera.test/inbox/conv1');
  });

  it('creates a Zendesk ticket once and links it to the conversation', async () => {
    const secret = JSON.stringify(encryptionService.encrypt(JSON.stringify({ subdomain: 'acme', email: 'a@acme.io', token: 't' })));
    jest.spyOn(IntegrationModel, 'findOne').mockResolvedValue({ credentialsEncrypted: secret } as never);
    const conversation = { _id: 'c1', provider: 'facebook', customer: { name: 'Ravi' }, lastMessageText: 'Where is my order?', metadata: {} };
    jest.spyOn(SocialConversationModel, 'findOne').mockResolvedValue(conversation as never);
    jest.spyOn(SocialMessageModel, 'find').mockReturnValue(mockQuery([]));
    const update = jest.spyOn(SocialConversationModel, 'updateOne').mockResolvedValue({} as never);
    global.fetch = jest.fn().mockResolvedValue(json({ ticket: { id: 7, status: 'new' } })) as never;

    const link = await new CrmService().createZendeskTicket('org', 'ws', 'c1', {});
    expect(link).toMatchObject({ ticketId: 7, url: 'https://acme.zendesk.com/agent/tickets/7' });
    expect(update).toHaveBeenCalledWith({ _id: 'c1' }, { $set: { 'metadata.crm': { zendesk: expect.objectContaining({ ticketId: 7 }) } } });

    (SocialConversationModel.findOne as jest.Mock).mockResolvedValue({ ...conversation, metadata: { crm: { zendesk: { ticketId: 7 } } } });
    await expect(new CrmService().createZendeskTicket('org', 'ws', 'c1', {})).rejects.toThrow(/already has Zendesk ticket #7/);
  });

  it('rejects a forged or expired Salesforce sign-in state', async () => {
    process.env.SALESFORCE_CLIENT_ID = 'id';
    process.env.SALESFORCE_CLIENT_SECRET = 'secret';
    const forged = jwt.sign({ organizationId: 'victim', workspaceId: 'ws' }, 'attacker-secret', { audience: 'voxera-salesforce-oauth' });
    await expect(new CrmService().completeSalesforceConnect('code', forged)).rejects.toThrow(/expired/);
    const wrongAudience = jwt.sign({ organizationId: 'o', workspaceId: 'w' }, config.jwtSecret, { audience: 'something-else' });
    await expect(new CrmService().completeSalesforceConnect('code', wrongAudience)).rejects.toThrow(/expired/);
  });
});

describe('Freshdesk client', () => {
  const creds = { domain: 'acme', apiKey: 'key123' };

  it('uses API-key basic auth and falls back to an external requester id without an email', async () => {
    const { FreshdeskClient } = await import('../src/modules/crm/freshdesk.client');
    const fetch = jest.fn().mockResolvedValue(json({ id: 9, status: 2 }));
    const client = new FreshdeskClient(creds, fetch as never);
    await client.createTicket({ subject: 'Help', description: 'line1\nline2', name: 'Ravi', externalRequesterId: 'voxera:instagram:u1', tags: ['voxera'] });
    const [url, init] = fetch.mock.calls[0];
    expect(url).toBe('https://acme.freshdesk.com/api/v2/tickets');
    expect(init.headers.Authorization).toBe(`Basic ${Buffer.from('key123:X').toString('base64')}`);
    const body = JSON.parse(init.body);
    expect(body).toMatchObject({ unique_external_id: 'voxera:instagram:u1', description: 'line1<br>line2', status: 2 });
    expect(body.email).toBeUndefined();
    expect(client.ticketUrl(9)).toBe('https://acme.freshdesk.com/a/tickets/9');
  });

  it('explains a bad API key', async () => {
    const { FreshdeskClient } = await import('../src/modules/crm/freshdesk.client');
    await expect(new FreshdeskClient(creds, jest.fn().mockResolvedValue(json({}, 401)) as never).verify()).rejects.toThrow(/rejected the API key/);
  });
});

describe('HubSpot client', () => {
  it('reuses a contact found by email and associates the deal and note with it', async () => {
    const { HubSpotClient, HUBSPOT_ASSOC } = await import('../src/modules/crm/hubspot.client');
    const fetch = jest
      .fn()
      .mockResolvedValueOnce(json({ results: [{ id: 'c55' }] }))
      .mockResolvedValueOnce(json({ id: 'd1' }))
      .mockResolvedValueOnce(json({ id: 'n1' }));
    const client = new HubSpotClient('pat-1', fetch as never);
    const contactId = await client.findOrCreateContact({ email: 'r@x.io' });
    expect(contactId).toBe('c55');
    await client.createDeal({ name: 'Ravi', contactId, description: 't' });
    await client.createNote({ body: 'a\nb', contactId, dealId: 'd1' });
    expect(fetch).toHaveBeenCalledTimes(3);
    const deal = JSON.parse(fetch.mock.calls[1][1].body);
    expect(deal.associations[0]).toEqual({ to: { id: 'c55' }, types: [{ associationCategory: 'HUBSPOT_DEFINED', associationTypeId: HUBSPOT_ASSOC.dealToContact }] });
    const note = JSON.parse(fetch.mock.calls[2][1].body);
    expect(note.properties.hs_note_body).toBe('a<br>b');
    expect(note.associations.map((a: any) => a.types[0].associationTypeId)).toEqual([HUBSPOT_ASSOC.noteToContact, HUBSPOT_ASSOC.noteToDeal]);
  });

  it('names the missing scope on 403', async () => {
    const { HubSpotClient } = await import('../src/modules/crm/hubspot.client');
    await expect(new HubSpotClient('t', jest.fn().mockResolvedValue(json({}, 403)) as never).portalId()).rejects.toThrow(/missing a scope/);
  });
});

describe('Zendesk two-way sync', () => {
  beforeEach(() => jest.restoreAllMocks());
  const crypto = require('crypto');
  const signingSecret = 'whsec';
  const sign = (ts: string, body: string) => crypto.createHmac('sha256', signingSecret).update(ts + body).digest('base64');
  const connection = () => ({
    _id: 'int1',
    organizationId: 'org',
    workspaceId: 'ws',
    config: { zendeskSync: { webhookId: 'w1', triggerId: 5, secretEncrypted: JSON.stringify(encryptionService.encrypt(signingSecret)) } },
  });

  it('verifies the Zendesk signature', async () => {
    const { verifyZendeskSignature } = await import('../src/modules/crm/zendesk.client');
    const ts = new Date().toISOString();
    expect(verifyZendeskSignature(signingSecret, ts, '{"a":1}', sign(ts, '{"a":1}'))).toBe(true);
    expect(verifyZendeskSignature(signingSecret, ts, '{"a":2}', sign(ts, '{"a":1}'))).toBe(false);
    expect(verifyZendeskSignature(signingSecret, undefined, '{}', 'x')).toBe(false);
  });

  it('rejects an unsigned call and a replayed one', async () => {
    jest.spyOn(IntegrationModel, 'findOne').mockResolvedValue(connection() as never);
    const body = '{"ticket_id":"7"}';
    const res1 = await new CrmService().handleZendeskWebhook('int1', { signature: 'forged', timestamp: new Date().toISOString() }, body, JSON.parse(body));
    expect(res1).toMatchObject({ accepted: false, reason: 'signature' });
    const old = new Date(Date.now() - 60 * 60_000).toISOString();
    const res2 = await new CrmService().handleZendeskWebhook('int1', { signature: sign(old, body), timestamp: old }, body, JSON.parse(body));
    expect(res2).toMatchObject({ accepted: false, reason: 'stale' });
  });

  it('updates the status and adds a new public reply once, as an internal note', async () => {
    jest.spyOn(IntegrationModel, 'findOne').mockResolvedValue(connection() as never);
    const conversation = { _id: 'c1', provider: 'facebook', metadata: { crm: { zendesk: { ticketId: 7, status: 'new' } } } };
    jest.spyOn(SocialConversationModel, 'findOne').mockResolvedValue(conversation as never);
    const save = jest.spyOn(SocialConversationModel, 'updateOne').mockResolvedValue({} as never);
    const note = jest.spyOn(SocialMessageModel, 'updateOne').mockResolvedValue({} as never);
    const payload = { ticket_id: '7', external_id: 'voxera:c1', status: 'Pending', comment: 'We have refunded your order.' };
    const raw = JSON.stringify(payload);
    const ts = new Date().toISOString();
    const res = await new CrmService().handleZendeskWebhook('int1', { signature: sign(ts, raw), timestamp: ts }, raw, payload);
    expect(res).toMatchObject({ accepted: true, updated: true });
    const saved = (save.mock.calls[0][1] as any).$set['metadata.crm'].zendesk;
    expect(saved.status).toBe('pending');
    expect(note).toHaveBeenCalledTimes(1);
    expect((note.mock.calls[0][1] as any).$setOnInsert).toMatchObject({ isInternalNote: true, conversationId: 'c1' });

    // Same comment again (a status-only change): no second note.
    (SocialConversationModel.findOne as jest.Mock).mockResolvedValue({ ...conversation, metadata: { crm: { zendesk: saved } } });
    await new CrmService().handleZendeskWebhook('int1', { signature: sign(ts, raw), timestamp: ts }, raw, payload);
    expect(note).toHaveBeenCalledTimes(1);
  });

  it('ignores a ticket that belongs to another conversation', async () => {
    jest.spyOn(IntegrationModel, 'findOne').mockResolvedValue(connection() as never);
    jest.spyOn(SocialConversationModel, 'findOne').mockResolvedValue({ _id: 'c1', metadata: { crm: { zendesk: { ticketId: 99 } } } } as never);
    const save = jest.spyOn(SocialConversationModel, 'updateOne').mockResolvedValue({} as never);
    const payload = { ticket_id: '7', external_id: 'voxera:c1', status: 'Solved' };
    const raw = JSON.stringify(payload);
    const ts = new Date().toISOString();
    expect(await new CrmService().handleZendeskWebhook('int1', { signature: sign(ts, raw), timestamp: ts }, raw, payload)).toMatchObject({ updated: false });
    expect(save).not.toHaveBeenCalled();
  });

  it('solves linked Zendesk and Freshdesk tickets when the conversation is resolved', async () => {
    const zd = JSON.stringify(encryptionService.encrypt(JSON.stringify({ subdomain: 'acme', email: 'a@acme.io', token: 't' })));
    const fd = JSON.stringify(encryptionService.encrypt(JSON.stringify({ domain: 'acme', apiKey: 'k' })));
    jest.spyOn(SocialConversationModel, 'findOne').mockReturnValue({
      lean: async () => ({ _id: 'c1', metadata: { crm: { zendesk: { ticketId: 7, status: 'open' }, freshdesk: { ticketId: 9, status: 'open' } } } }),
    } as never);
    jest.spyOn(IntegrationModel, 'findOne').mockImplementation(((q: any) => Promise.resolve({ credentialsEncrypted: q.integrationId === 'int-zendesk' ? zd : fd })) as never);
    jest.spyOn(SocialConversationModel, 'updateOne').mockResolvedValue({} as never);
    const fetch = jest.fn().mockResolvedValue(json({ ticket: { id: 7, status: 'solved' }, id: 9, status: 4 }));
    global.fetch = fetch as never;
    const res = await new CrmService().onConversationResolved('org', 'ws', 'c1');
    expect(res.solved).toBe(2);
    const calls = fetch.mock.calls.map(([u, i]: any) => `${i.method} ${u}`);
    expect(calls).toContain('PUT https://acme.zendesk.com/api/v2/tickets/7.json');
    expect(calls).toContain('PUT https://acme.freshdesk.com/api/v2/tickets/9');
    const zBody = JSON.parse(fetch.mock.calls.find(([u]: any) => u.includes('zendesk'))[1].body);
    expect(zBody.ticket).toMatchObject({ status: 'solved', comment: { public: false } });
  });
});
