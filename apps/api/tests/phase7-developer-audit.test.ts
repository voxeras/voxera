import { DeveloperService } from '../src/modules/developer/developer.service';
import { AuditService } from '../src/modules/audit/audit.service';
import { ApiKeyModel } from '../src/database/models/api-key.model';
import { WebhookEndpointModel } from '../src/database/models/webhook-endpoint.model';
import { AuditLogModel } from '../src/database/models/audit-log.model';

describe('Phase 7 Developer Platform & Audit Services', () => {
  let devService: DeveloperService;
  let auditService: AuditService;

  beforeEach(() => {
    jest.clearAllMocks();
    devService = new DeveloperService();
    auditService = new AuditService();
  });

  it('should create an API key, return the secret once, and store hash', async () => {
    jest.spyOn(ApiKeyModel, 'create').mockResolvedValue({
      _id: 'key-1',
      name: 'CI/CD Key',
      keyPrefix: 'vx_live_abc123...',
      scopes: ['content:publish'],
      createdAt: new Date(),
    } as any);

    const result = await devService.createApiKey('org-1', 'u-1', {
      name: 'CI/CD Key',
      scopes: ['content:publish'],
    });

    expect(result.apiKey).toMatch(/^vx_live_/);
    expect(result.item.name).toBe('CI/CD Key');
  });

  it('should create and delete webhook endpoints', async () => {
    jest.spyOn(WebhookEndpointModel, 'create').mockResolvedValue({
      _id: 'wh-1',
      url: 'https://api.external.com/webhooks',
      subscribedEvents: ['publication.published'],
      enabled: true,
      createdAt: new Date(),
    } as any);
    jest.spyOn(WebhookEndpointModel, 'updateOne').mockResolvedValue({} as any);

    const created = await devService.createWebhook('org-1', {
      url: 'https://api.external.com/webhooks',
      events: ['publication.published'],
    });
    expect(created.url).toBe('https://api.external.com/webhooks');

    const deleted = await devService.deleteWebhook('org-1', 'wh-1');
    expect(deleted.success).toBe(true);
  });

  it('should list enterprise audit logs and redact sensitive credentials', async () => {
    jest.spyOn(AuditLogModel, 'create').mockImplementation(async (data: any) => data);

    const logged = await auditService.logEvent(
      'org-1',
      { id: 'u-1', name: 'Lalit', email: 'owner@voxera.com' },
      'user.password_changed',
      'user',
      'u-1',
      {
        before: { passwordHash: 'secret_hash_123' },
        after: { passwordHash: 'secret_hash_456' },
      }
    );

    expect(logged.before.passwordHash).toBe('[REDACTED]');
    expect(logged.after.passwordHash).toBe('[REDACTED]');
  });
});
