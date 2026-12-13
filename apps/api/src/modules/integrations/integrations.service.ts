import { IntegrationModel } from '@voxera/db/models/integration.model';
import { encryptionService } from '../../common/services/encryption.service';
import { BadRequestError } from '../../common/errors/bad-request-error';
import type { EncryptedField } from '@voxera/types';
import { config, shopifyReady } from '../../config/index';
import { mediaService } from '../media/media.service';
import type { TenantContext } from '@voxera/types';
import { ZendeskClient, parseZendeskCredentials } from '../crm/zendesk.client';
import { FreshdeskClient, normalizeFreshdeskDomain, parseFreshdeskCredentials } from '../crm/freshdesk.client';

export type DestinationKind = 'webhook' | 'token' | 'oauth';

export const INTEGRATION_EVENTS = [
  'publication.live',
  'publication.failed',
  'listening.spike',
  'inbox.comment',
  'approval.requested',
] as const;

export const INTEGRATION_CATALOG: Array<{
  integrationId: string;
  name: string;
  category: 'messaging' | 'crm' | 'storage';
  kind: DestinationKind;
  description: string;
}> = [
  {
    integrationId: 'int-slack',
    name: 'Slack',
    category: 'messaging',
    kind: 'webhook',
    description: 'Incoming webhook for a message when a post goes live or fails.',
  },
  {
    integrationId: 'int-teams',
    name: 'Microsoft Teams',
    category: 'messaging',
    kind: 'webhook',
    description: 'Incoming webhook for a message when a post goes live or fails.',
  },
  {
    integrationId: 'int-discord',
    name: 'Discord',
    category: 'messaging',
    kind: 'webhook',
    description: 'Discord incoming webhook for the same live, failed, or listening events.',
  },
  {
    integrationId: 'int-webhook',
    name: 'Generic webhook',
    category: 'crm',
    kind: 'webhook',
    description: 'Any HTTPS endpoint. Voxera POSTs the JSON event you allow-list.',
  },
  {
    integrationId: 'int-zapier',
    name: 'Zapier',
    category: 'crm',
    kind: 'webhook',
    description: 'Catch hook that receives a JSON event when a post goes live or fails.',
  },
  {
    integrationId: 'int-hubspot',
    name: 'HubSpot CRM',
    category: 'crm',
    kind: 'token',
    description: 'Private app token (contacts and deals scopes). Create deals from inbox conversations, log them to the timeline, and get a note when a post goes live or fails.',
  },
  {
    integrationId: 'int-zendesk',
    name: 'Zendesk',
    category: 'crm',
    kind: 'token',
    description: 'Agent email and API token. Turn inbox conversations into Zendesk tickets and see their status in Voxera.',
  },
  {
    integrationId: 'int-freshdesk',
    name: 'Freshdesk',
    category: 'crm',
    kind: 'token',
    description: 'Helpdesk domain and agent API key. Turn inbox conversations into Freshdesk tickets; resolving the conversation resolves the ticket.',
  },
  {
    integrationId: 'int-salesforce',
    name: 'Salesforce',
    category: 'crm',
    kind: 'oauth',
    description: 'Sign in with Salesforce. Create leads from inbox conversations and log them as activities.',
  },
  {
    integrationId: 'int-canva',
    name: 'Canva webhook',
    category: 'storage',
    kind: 'webhook',
    description: 'Optional publish webhook only. Import designs from Media with Canva Connect when CANVA_CLIENT_ID is set.',
  },
  {
    integrationId: 'int-dropbox',
    name: 'Dropbox',
    category: 'storage',
    kind: 'token',
    description: 'Paste a Dropbox refresh token to list and import a file into the media library.',
  },
  {
    integrationId: 'int-shopify',
    name: 'Shopify',
    category: 'crm',
    kind: 'token',
    description: 'Admin API token. Lists products for Instagram shopping tags only.',
  },
];

function catalogItem(integrationId: string) {
  return INTEGRATION_CATALOG.find((item) => item.integrationId === integrationId);
}

function present(connection: {
  integrationId: string;
  name: string;
  category: string;
  enabled: boolean;
  credentialsEncrypted?: string | null;
  config?: Record<string, unknown> | null;
}) {
  const spec = catalogItem(connection.integrationId);
  const config = connection.config || {};
  const hasDestination = Boolean(connection.credentialsEncrypted);
  return {
    id: connection.integrationId,
    name: connection.name,
    category: connection.category,
    description: spec?.description || 'Third-party integration connection',
    destinationKind: (config.destinationKind as DestinationKind) || spec?.kind || 'webhook',
    connected: Boolean(connection.enabled && hasDestination),
    hasDestination,
    lastDeliveryAt: typeof config.lastDeliveryAt === 'string' ? config.lastDeliveryAt : null,
    lastDeliveryError: typeof config.lastDeliveryError === 'string' ? config.lastDeliveryError : null,
    events: Array.isArray(config.events) ? config.events : [...INTEGRATION_EVENTS],
    twoWaySync: Boolean((config.zendeskSync as { webhookId?: string } | undefined)?.webhookId),
  };
}

export class IntegrationsService {
  public async listIntegrations(organizationId: string, workspaceId: string) {
    const existing = await IntegrationModel.find({ organizationId, workspaceId, deletedAt: null });
    const known = new Set(existing.map((item) => item.integrationId));
    for (const item of INTEGRATION_CATALOG) {
      if (known.has(item.integrationId)) continue;
      await IntegrationModel.create({
        organizationId,
        workspaceId,
        integrationId: item.integrationId,
        name: item.name,
        category: item.category,
        enabled: false,
      });
    }
    const connections = await IntegrationModel.find({ organizationId, workspaceId, deletedAt: null });
    const order = new Map(INTEGRATION_CATALOG.map((item, index) => [item.integrationId, index]));
    return connections
      .filter((item) => order.has(item.integrationId))
      .sort((a, b) => (order.get(a.integrationId) ?? 99) - (order.get(b.integrationId) ?? 99))
      .map((item) => present(item));
  }

  public async saveDestination(
    organizationId: string,
    workspaceId: string,
    integrationId: string,
    destination: string,
    signingSecret?: string,
    fields?: Record<string, string>
  ) {
    const spec = catalogItem(integrationId);
    if (!spec) throw new BadRequestError('Unknown integration');
    if (spec.kind === 'oauth') throw new BadRequestError(`Connect ${spec.name} with its sign-in button.`);
    let secret = destination.trim();
    if (integrationId === 'int-zendesk') {
      const subdomain = String(fields?.subdomain || '').trim().toLowerCase().replace(/\.zendesk\.com.*$/, '').replace(/^https?:\/\//, '');
      const email = String(fields?.email || '').trim();
      if (!/^[a-z0-9][a-z0-9-]{0,62}$/.test(subdomain)) throw new BadRequestError('Enter your Zendesk subdomain, e.g. "acme" for acme.zendesk.com');
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new BadRequestError('Enter the email of the Zendesk agent who owns the API token');
      const creds = { subdomain, email, token: secret };
      // Fail now, not on the first ticket, if the details are wrong.
      await new ZendeskClient(creds).verify().catch((err: Error) => {
        throw new BadRequestError(err.message);
      });
      secret = JSON.stringify(creds);
    }
    if (integrationId === 'int-freshdesk') {
      const domain = normalizeFreshdeskDomain(fields?.domain || '');
      if (!/^[a-z0-9][a-z0-9-]{0,62}$/.test(domain)) throw new BadRequestError('Enter your Freshdesk domain, e.g. "acme" for acme.freshdesk.com');
      const creds = { domain, apiKey: secret };
      await new FreshdeskClient(creds).verify().catch((err: Error) => {
        throw new BadRequestError(err.message);
      });
      secret = JSON.stringify(creds);
    }
    if (spec.kind === 'webhook') {
      let url: URL;
      try {
        url = new URL(secret);
      } catch {
        throw new BadRequestError('Paste an https webhook URL');
      }
      if (url.protocol !== 'https:') throw new BadRequestError('The webhook URL must start with https://');
    } else if (integrationId !== 'int-zendesk' && integrationId !== 'int-freshdesk' && secret.length < 8) {
      throw new BadRequestError(
        integrationId === 'int-dropbox'
          ? 'Paste a Dropbox refresh token'
          : integrationId === 'int-shopify'
            ? 'Paste a Shopify Admin API token'
            : 'Paste a HubSpot private app token'
      );
    }

    const stored =
      integrationId === 'int-slack'
        ? JSON.stringify({ url: secret, signingSecret: (signingSecret || '').trim() })
        : secret;
    const encrypted = JSON.stringify(encryptionService.encrypt(stored));
    const connection = await IntegrationModel.findOneAndUpdate(
      { organizationId, workspaceId, integrationId },
      {
        $set: {
          name: spec.name,
          category: spec.category,
          enabled: true,
          credentialsEncrypted: encrypted,
          deletedAt: null,
          'config.destinationKind': spec.kind,
        },
      },
      { upsert: true, returnDocument: 'after' }
    );
    return present(connection);
  }

  public async toggleIntegration(
    organizationId: string,
    workspaceId: string,
    integrationId: string,
    enabled: boolean
  ) {
    if (!catalogItem(integrationId)) throw new BadRequestError('Unknown integration');
    const connection = await IntegrationModel.findOne({
      organizationId,
      workspaceId,
      integrationId,
      deletedAt: null,
    });
    if (enabled && !connection?.credentialsEncrypted) {
      throw new BadRequestError('Add a destination before turning this on.');
    }
    const spec = catalogItem(integrationId);
    const updated = await IntegrationModel.findOneAndUpdate(
      { organizationId, workspaceId, integrationId },
      {
        $set: {
          enabled,
          ...(spec ? { name: spec.name, category: spec.category } : {}),
        },
      },
      { upsert: true, returnDocument: 'after' }
    );
    return present(updated);
  }

  public async setEvents(
    organizationId: string,
    workspaceId: string,
    integrationId: string,
    events: string[]
  ) {
    if (!catalogItem(integrationId)) throw new BadRequestError('Unknown integration');
    const allowed = events.filter((event) => (INTEGRATION_EVENTS as readonly string[]).includes(event));
    const updated = await IntegrationModel.findOneAndUpdate(
      { organizationId, workspaceId, integrationId },
      { $set: { 'config.events': allowed } },
      { returnDocument: 'after' }
    );
    if (!updated) throw new BadRequestError('Save a destination first.');
    return present(updated);
  }

  public async testSend(organizationId: string, workspaceId: string, integrationId: string) {
    const connection = await IntegrationModel.findOne({
      organizationId,
      workspaceId,
      integrationId,
      deletedAt: null,
      credentialsEncrypted: { $nin: [null, ''] },
    });
    if (!connection) throw new BadRequestError('Save a destination first.');
    if (integrationId === 'int-zendesk' || integrationId === 'int-salesforce' || integrationId === 'int-freshdesk') {
      // These act on conversations rather than receive events: "test" checks the credentials.
      try {
        if (integrationId === 'int-freshdesk') {
          await new FreshdeskClient(parseFreshdeskCredentials(decryptIntegrationSecret(connection.credentialsEncrypted!))).verify();
        } else if (integrationId === 'int-zendesk') {
          await new ZendeskClient(parseZendeskCredentials(decryptIntegrationSecret(connection.credentialsEncrypted!))).verify();
        } else {
          const tokens = JSON.parse(decryptIntegrationSecret(connection.credentialsEncrypted!));
          if (!tokens?.refreshToken) throw new Error('Salesforce connection is incomplete. Reconnect it.');
        }
        connection.config = { ...(connection.config || {}), lastDeliveryAt: new Date().toISOString(), lastDeliveryError: null };
      } catch (err) {
        connection.config = { ...(connection.config || {}), lastDeliveryError: err instanceof Error ? err.message : String(err) };
        connection.markModified('config');
        await connection.save();
        throw new BadRequestError(err instanceof Error ? err.message : 'Connection check failed');
      }
      connection.markModified('config');
      await connection.save();
      return present(connection);
    }
    const { deliverIntegrationEvent } = await import('./publish-notifier');
    await deliverIntegrationEvent(connection, 'Voxera test: this destination is connected.', {
      event: 'publication.live',
      status: 'live',
      provider: 'voxera',
      accountName: 'test',
      text: 'Test send',
      url: null,
      error: null,
      publishedAt: new Date().toISOString(),
    });
    connection.config = {
      ...(connection.config || {}),
      lastDeliveryAt: new Date().toISOString(),
      lastDeliveryError: null,
    };
    connection.markModified('config');
    await connection.save();
    return present(connection);
  }

  public async shopifyProducts(organizationId: string, workspaceId: string) {
    const token = await this.destinationSecret(organizationId, workspaceId, 'int-shopify');
    const domain = (config.shopify.storeDomain || '').replace(/^https?:\/\//, '').replace(/\/+$/, '');
    if (!shopifyReady() && !token) {
      return { products: [], note: 'Shopify stays disconnected until SHOPIFY_STORE_DOMAIN and an Admin API token are set.' };
    }
    if (!domain) {
      return { products: [], note: 'Set SHOPIFY_STORE_DOMAIN to list products.' };
    }
    const access = token || config.shopify.adminToken || '';
    const response = await fetch(`https://${domain}/admin/api/2024-10/products.json?limit=50`, {
      headers: { 'X-Shopify-Access-Token': access },
    });
    const body = (await response.json().catch(() => ({}))) as {
      errors?: string;
      products?: Array<{ id?: string | number; title?: string; image?: { src?: string } }>;
    };
    if (!response.ok) {
      return { products: [], note: body.errors || 'Shopify did not return products.' };
    }
    const products = Array.isArray(body.products)
      ? body.products.map((product) => ({
          id: String(product.id),
          title: String(product.title || ''),
          image: product.image?.src || null,
        }))
      : [];
    return { products, note: products.length === 0 ? 'Shopify returned no products.' : null };
  }

  public async dropboxFiles(organizationId: string, workspaceId: string) {
    const refresh = await this.destinationSecret(organizationId, workspaceId, 'int-dropbox');
    if (!refresh) {
      return { files: [], note: 'Paste a Dropbox refresh token to list files.' };
    }
    const access = await dropboxAccessToken(refresh);
    if (!access) return { files: [], note: 'Dropbox did not accept that refresh token.' };
    const response = await fetch('https://api.dropboxapi.com/2/files/list_folder', {
      method: 'POST',
      headers: { Authorization: `Bearer ${access}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: '' }),
    });
    const body = (await response.json().catch(() => ({}))) as {
      error_summary?: string;
      entries?: Array<{ '.tag'?: string; id?: string; name?: string; path_display?: string }>;
    };
    if (!response.ok) {
      return { files: [], note: body.error_summary || 'Dropbox did not return files.' };
    }
    const files = (Array.isArray(body.entries) ? body.entries : [])
      .filter((entry) => entry['.tag'] === 'file')
      .map((entry) => ({ id: entry.id, name: entry.name, path: entry.path_display }));
    return { files, note: files.length === 0 ? 'This Dropbox folder is empty.' : null };
  }

  public async dropboxImport(
    organizationId: string,
    workspaceId: string,
    userId: string,
    tenantContext: TenantContext,
    path: string
  ) {
    const refresh = await this.destinationSecret(organizationId, workspaceId, 'int-dropbox');
    if (!refresh) throw new BadRequestError('Paste a Dropbox refresh token first.');
    const access = await dropboxAccessToken(refresh);
    if (!access) throw new BadRequestError('Dropbox did not accept that refresh token.');
    const response = await fetch('https://content.dropboxapi.com/2/files/download', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${access}`,
        'Dropbox-API-Arg': JSON.stringify({ path }),
      },
    });
    if (!response.ok) throw new BadRequestError('Dropbox did not return that file.');
    const buffer = Buffer.from(await response.arrayBuffer());
    const filename = path.split('/').pop() || 'dropbox-file';
    const mimeType = response.headers.get('content-type') || 'application/octet-stream';
    const asset = await mediaService.createAssetFromBuffer(userId, tenantContext, {
      filename,
      mimeType,
      body: buffer,
    });
    return { id: asset._id.toString(), originalFilename: asset.originalFilename };
  }

  private async destinationSecret(organizationId: string, workspaceId: string, integrationId: string) {
    const connection = await IntegrationModel.findOne({
      organizationId,
      workspaceId,
      integrationId,
      enabled: true,
      deletedAt: null,
      credentialsEncrypted: { $nin: [null, ''] },
    });
    if (!connection?.credentialsEncrypted) return null;
    return decryptIntegrationSecret(connection.credentialsEncrypted);
  }
}

async function dropboxAccessToken(refreshToken: string) {
  if (!config.dropbox.appKey || !config.dropbox.appSecret) return null;
  const response = await fetch('https://api.dropboxapi.com/oauth2/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'refresh_token',
      refresh_token: refreshToken,
      client_id: config.dropbox.appKey,
      client_secret: config.dropbox.appSecret,
    }),
  });
  const body = (await response.json().catch(() => ({}))) as { access_token?: string };
  return response.ok ? String(body.access_token || '') : null;
}

export function decryptIntegrationSecret(stored: string): string {
  const field = JSON.parse(stored) as EncryptedField;
  return encryptionService.decrypt(field);
}

export function parseSlackDestination(secret: string): { url: string; signingSecret: string } {
  try {
    const parsed = JSON.parse(secret) as { url?: string; signingSecret?: string };
    if (parsed && typeof parsed.url === 'string') {
      return { url: parsed.url, signingSecret: parsed.signingSecret || '' };
    }
  } catch {
    // Older saves stored the webhook URL alone.
  }
  return { url: secret, signingSecret: '' };
}
