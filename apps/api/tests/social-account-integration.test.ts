import { SocialAccountService } from '../src/modules/social/social-account.service';
import { SocialProviderAccountModel } from '../src/database/models/social-provider-account.model';
import { SocialAccountConnectionModel } from '../src/database/models/social-account-connection.model';
import { SocialProviderCredentialModel } from '../src/database/models/social-provider-credential.model';
import { SocialConnectionSessionModel } from '../src/database/models/social-connection-session.model';
import { WorkspaceModel } from '../src/database/models/workspace.model';
import { OutboxEventModel } from '../src/database/models/outbox-event.model';
import { encryptionService } from '../src/common/services/encryption.service';
import { ProviderRegistry } from '@voxera/social';
import {
  SocialAccountOwnedByAnotherOrganizationError,
  SocialConnectionSessionNotFoundError,
} from '@voxera/social';

describe('Canonical Social Account & Workspace Connection Multi-Tenant Suite (Phase 4)', () => {
  let accountService: SocialAccountService;
  let mockRegistry: ProviderRegistry;

  const orgAId = '607f1f77bcf86cd799439001';
  const orgBId = '607f1f77bcf86cd799439002';
  const wsA1Id = '707f1f77bcf86cd799439011';
  const wsA2Id = '707f1f77bcf86cd799439012';
  const userA: any = { id: '507f1f77bcf86cd799439099', email: 'admin@orga.com' };
  const tenantA: any = { organizationId: orgAId, workspaceId: wsA1Id, orgRole: 'admin' };

  beforeEach(() => {
    jest.clearAllMocks();
    mockRegistry = new ProviderRegistry();
    accountService = new SocialAccountService(mockRegistry);

    jest.spyOn(OutboxEventModel, 'create').mockResolvedValue({} as any);
  });

  describe('1. Canonical Ownership Rule & Multi-Tenant Isolation', () => {
    it('should REJECT confirmation if social account is already owned by another organization', async () => {
      const encryptedCreds = encryptionService.encrypt(
        JSON.stringify({ primary: { accessToken: 'token-123' }, accountMap: {} })
      );

      // Mock active discovery session for Org A
      jest.spyOn(SocialConnectionSessionModel, 'findOne').mockResolvedValue({
        _id: 'session-1',
        organizationId: orgAId,
        userId: userA.id,
        status: 'pending',
        expiresAt: new Date(Date.now() + 3600000),
        encryptedTempCredentials: encryptedCreds,
        discoveredAccounts: [
          {
            provider: 'meta',
            providerAccountId: 'fb-page-999',
            providerAccountType: 'facebook_page',
            username: 'contested_page',
            displayName: 'Contested Facebook Page',
            capabilities: {},
          },
        ],
        save: jest.fn(),
      } as any);

      // Mock that fb-page-999 is ALREADY OWNED by Org B!
      jest.spyOn(SocialProviderAccountModel, 'findOne').mockResolvedValue({
        _id: 'existing-account-id',
        organizationId: orgBId, // Belongs to Organization B!
        provider: 'meta',
        providerAccountId: 'fb-page-999',
      } as any);

      await expect(
        accountService.confirmConnectionSession('session-1', userA, tenantA, {
          accountIds: ['fb-page-999'],
          workspaceAssignments: [{ providerAccountId: 'fb-page-999', workspaceIds: [wsA1Id] }],
        })
      ).rejects.toThrow(SocialAccountOwnedByAnotherOrganizationError);
    });

    it('should successfully connect and create canonical account and encrypted credentials when owned by current org', async () => {
      const encryptedCreds = encryptionService.encrypt(
        JSON.stringify({ primary: { accessToken: 'token-456' }, accountMap: {} })
      );

      jest.spyOn(SocialConnectionSessionModel, 'findOne').mockResolvedValue({
        _id: 'session-2',
        organizationId: orgAId,
        userId: userA.id,
        status: 'pending',
        expiresAt: new Date(Date.now() + 3600000),
        encryptedTempCredentials: encryptedCreds,
        discoveredAccounts: [
          {
            provider: 'meta',
            providerAccountId: 'fb-page-fresh-100',
            providerAccountType: 'facebook_page',
            username: 'fresh_page',
            displayName: 'Fresh Facebook Page',
            capabilities: {},
          },
        ],
        save: jest.fn(),
      } as any);

      // Not owned by any other org
      jest.spyOn(SocialProviderAccountModel, 'findOne').mockResolvedValue(null);

      jest.spyOn(SocialProviderAccountModel, 'create').mockResolvedValue({
        _id: 'canonical-acc-100',
        organizationId: orgAId,
        provider: 'meta',
        providerAccountId: 'fb-page-fresh-100',
        username: 'fresh_page',
        displayName: 'Fresh Facebook Page',
        status: 'active',
        capabilities: {},
      } as any);

      jest.spyOn(WorkspaceModel, 'findOne').mockResolvedValue({
        _id: wsA1Id,
        organizationId: orgAId,
      } as any);

      jest.spyOn(SocialProviderCredentialModel, 'findOneAndUpdate').mockResolvedValue({} as any);
      jest.spyOn(SocialAccountConnectionModel, 'findOneAndUpdate').mockResolvedValue({} as any);

      const result = await accountService.confirmConnectionSession('session-2', userA, tenantA, {
        accountIds: ['fb-page-fresh-100'],
        workspaceAssignments: [{ providerAccountId: 'fb-page-fresh-100', workspaceIds: [wsA1Id] }],
      });

      expect(result).toHaveLength(1);
      expect(result[0].id).toBe('canonical-acc-100');
      expect(SocialProviderCredentialModel.findOneAndUpdate).toHaveBeenCalledWith(
        expect.objectContaining({
          organizationId: orgAId,
          socialProviderAccountId: 'canonical-acc-100',
        }),
        expect.objectContaining({
          encryptedValue: expect.objectContaining({
            algorithm: 'aes-256-gcm',
            ciphertext: expect.any(String),
            authTag: expect.any(String),
            iv: expect.any(String),
          }),
        }),
        expect.any(Object)
      );
    });
  });

  describe('2. Workspace Multi-Connection Sharing', () => {
    it('should assign a single canonical account to multiple workspaces within the same organization', async () => {
      jest.spyOn(SocialProviderAccountModel, 'findOne').mockResolvedValue({
        _id: 'canonical-acc-100',
        organizationId: orgAId,
        provider: 'meta',
        providerAccountId: 'fb-page-100',
      } as any);

      jest.spyOn(SocialAccountConnectionModel, 'find').mockResolvedValue([
        { workspaceId: wsA1Id },
      ] as any);

      jest.spyOn(WorkspaceModel, 'findOne').mockResolvedValue({
        _id: wsA2Id,
        organizationId: orgAId,
      } as any);

      jest.spyOn(SocialAccountConnectionModel, 'findOneAndUpdate').mockResolvedValue({
        workspaceId: wsA2Id,
        socialProviderAccountId: 'canonical-acc-100',
        status: 'active',
      } as any);

      const conn = await accountService.assignWorkspace(
        orgAId,
        'canonical-acc-100',
        wsA2Id,
        userA
      );

      expect(conn).toBeDefined();
      expect(SocialAccountConnectionModel.findOneAndUpdate).toHaveBeenCalledWith(
        {
          organizationId: orgAId,
          workspaceId: wsA2Id,
          socialProviderAccountId: 'canonical-acc-100',
        },
        expect.objectContaining({ status: 'active' }),
        { upsert: true, new: true }
      );
    });

    it('should disconnect workspace connection without disconnecting other workspaces', async () => {
      const mockConnSave = jest.fn();
      jest.spyOn(SocialAccountConnectionModel, 'findOne').mockResolvedValue({
        organizationId: orgAId,
        workspaceId: wsA1Id,
        socialProviderAccountId: 'canonical-acc-100',
        status: 'active',
        save: mockConnSave,
      } as any);

      await accountService.removeWorkspaceAssignment(
        orgAId,
        'canonical-acc-100',
        wsA1Id,
        userA
      );

      expect(mockConnSave).toHaveBeenCalled();
      expect(OutboxEventModel.create).toHaveBeenCalledWith(
        expect.objectContaining({
          eventType: 'social.account.workspace_disconnected',
        })
      );
    });
  });

  describe('3. Organization-Level Account Disconnect', () => {
    it('should disconnect canonical account, disconnect all workspace links, and revoke credentials', async () => {
      const mockAccSave = jest.fn();
      jest.spyOn(SocialProviderAccountModel, 'findOne').mockResolvedValue({
        _id: 'canonical-acc-100',
        organizationId: orgAId,
        provider: 'meta',
        providerAccountId: 'fb-page-100',
        status: 'active',
        save: mockAccSave,
      } as any);

      jest.spyOn(SocialAccountConnectionModel, 'updateMany').mockResolvedValue({} as any);
      jest.spyOn(SocialProviderCredentialModel, 'updateMany').mockResolvedValue({} as any);

      await accountService.disconnectAccount(orgAId, 'canonical-acc-100', userA);

      expect(mockAccSave).toHaveBeenCalled();
      expect(SocialAccountConnectionModel.updateMany).toHaveBeenCalledWith(
        { organizationId: orgAId, socialProviderAccountId: 'canonical-acc-100' },
        { status: 'disconnected', disconnectedAt: expect.any(Date) }
      );
      expect(SocialProviderCredentialModel.updateMany).toHaveBeenCalledWith(
        { organizationId: orgAId, socialProviderAccountId: 'canonical-acc-100' },
        { status: 'revoked' }
      );
    });
  });
});
