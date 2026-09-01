import crypto from 'crypto';
import { ApiKeyModel } from '../../database/models/api-key.model';
import { WebhookEndpointModel } from '../../database/models/webhook-endpoint.model';
import { NotFoundError } from '../../common/errors';

export class DeveloperService {
  public async listApiKeys(organizationId: string) {
    const keys = await ApiKeyModel.find({
      organizationId,
      revokedAt: null,
      deletedAt: null,
    }).sort({ createdAt: -1 });

    return keys.map((k) => ({
      id: k._id.toString(),
      name: k.name,
      keyPrefix: k.keyPrefix,
      scopes: k.scopes,
      lastUsedAt: k.lastUsedAt ? k.lastUsedAt.toISOString() : null,
      expiresAt: k.expiresAt ? k.expiresAt.toISOString() : null,
      createdAt: k.createdAt.toISOString(),
    }));
  }

  public async createApiKey(
    organizationId: string,
    userId: string,
    data: { name: string; scopes: string[]; expiresInDays?: number }
  ) {
    const randomSecret = crypto.randomBytes(24).toString('hex');
    const fullApiKey = `vx_live_${randomSecret}`;
    const keyPrefix = `vx_live_${randomSecret.slice(0, 6)}...`;
    const hashedSecret = crypto.createHash('sha256').update(fullApiKey).digest('hex');

    const expiresAt = data.expiresInDays
      ? new Date(Date.now() + data.expiresInDays * 24 * 60 * 60 * 1000)
      : null;

    const key = await ApiKeyModel.create({
      organizationId,
      name: data.name,
      keyPrefix,
      hashedSecret,
      scopes: data.scopes,
      expiresAt,
      createdBy: userId,
    });

    return {
      apiKey: fullApiKey, // Only returned once!
      item: {
        id: key._id.toString(),
        name: key.name,
        keyPrefix: key.keyPrefix,
        scopes: key.scopes,
        lastUsedAt: null,
        expiresAt: key.expiresAt ? key.expiresAt.toISOString() : null,
        createdAt: key.createdAt.toISOString(),
      },
    };
  }

  public async deleteApiKey(organizationId: string, apiKeyId: string) {
    const key = await ApiKeyModel.findOne({ _id: apiKeyId, organizationId });
    if (!key) throw new NotFoundError('API key not found');

    key.revokedAt = new Date();
    await key.save();
    return { success: true };
  }

  public async listWebhooks(organizationId: string) {
    const webhooks = await WebhookEndpointModel.find({
      organizationId,
      deletedAt: null,
    }).sort({ createdAt: -1 });

    return webhooks.map((w) => ({
      id: w._id.toString(),
      url: w.url,
      description: w.description,
      events: w.subscribedEvents,
      secret: 'whsec_••••••••••••',
      enabled: w.enabled,
      createdAt: w.createdAt.toISOString(),
    }));
  }

  public async createWebhook(organizationId: string, data: { url: string; subscribedEvents?: string[]; events?: string[]; description?: string }) {
    const secret = `whsec_${crypto.randomBytes(16).toString('hex')}`;
    const subscribedEvents = data.subscribedEvents || data.events || ['publication.published', 'publication.failed'];

    const webhook = await WebhookEndpointModel.create({
      organizationId,
      url: data.url,
      description: data.description,
      subscribedEvents,
      secretEncrypted: secret,
      enabled: true,
      failureCount: 0,
    });

    return {
      id: webhook._id.toString(),
      url: webhook.url,
      description: webhook.description,
      events: webhook.subscribedEvents,
      secret,
      enabled: webhook.enabled,
      createdAt: webhook.createdAt.toISOString(),
    };
  }

  public async deleteWebhook(organizationId: string, webhookId: string) {
    await WebhookEndpointModel.updateOne(
      { _id: webhookId, organizationId },
      { $set: { deletedAt: new Date() } }
    );
    return { success: true };
  }
}
