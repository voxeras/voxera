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
