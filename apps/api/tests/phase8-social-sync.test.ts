import { SocialSyncService } from '../src/modules/social/sync.service';
import { SocialSyncCheckpointModel } from '../src/database/models/social-sync-checkpoint.model';
import { SocialProviderAccountModel } from '../src/database/models/social-provider-account.model';

jest.mock('../src/database/models/social-sync-checkpoint.model', () => ({
  SocialSyncCheckpointModel: {
    find: jest.fn(),
    findOne: jest.fn(),
    create: jest.fn(),
    findOneAndUpdate: jest.fn(),
  },
}));

jest.mock('../src/database/models/social-provider-account.model', () => ({
  SocialProviderAccountModel: {
    findOne: jest.fn(),
  },
}));

describe('Phase 8 — Live Social Data & Listening Integration', () => {
  let syncService: SocialSyncService;

  beforeEach(() => {
    jest.clearAllMocks();
    syncService = new SocialSyncService();
  });

  describe('SocialSyncService Checkpoints', () => {
    it('lists all sync checkpoints for an organization', async () => {
      (SocialSyncCheckpointModel.find as jest.Mock).mockReturnValue({
        sort: jest.fn().mockResolvedValue([
          {
            _id: 'cp-1',
            socialProviderAccountId: 'acc-1',
            provider: 'instagram',
            syncType: 'metrics',
            status: 'completed',
            lastSyncedAt: new Date(),
            consecutiveFailures: 0,
          },
        ]),
      });

      const checkpoints = await syncService.getCheckpoints('org-1');
      expect(checkpoints.length).toBe(1);
      expect(checkpoints[0].provider).toBe('instagram');
      expect(checkpoints[0].status).toBe('completed');
    });

    it('creates a new checkpoint when one does not exist', async () => {
      (SocialSyncCheckpointModel.findOne as jest.Mock).mockResolvedValue(null);
      (SocialSyncCheckpointModel.create as jest.Mock).mockResolvedValue({
        _id: 'cp-new',
        socialProviderAccountId: 'acc-2',
        provider: 'linkedin',
        syncType: 'metrics',
        status: 'idle',
      });

      const cp = await syncService.getOrCreateCheckpoint('org-1', 'acc-2', 'linkedin', 'metrics');
      expect(cp._id).toBe('cp-new');
      expect(SocialSyncCheckpointModel.create).toHaveBeenCalled();
    });

    it('updates cursor and completes sync upon successful ingestion', async () => {
      (SocialSyncCheckpointModel.findOneAndUpdate as jest.Mock).mockResolvedValue({
        status: 'completed',
        cursor: 'next_page_token_123',
      });

      const updated = await syncService.updateCheckpoint('acc-1', 'metrics', {
        cursor: 'next_page_token_123',
        status: 'completed',
      });

      expect(updated?.status).toBe('completed');
    });

    it('rejects sync trigger for unsupported provider capabilities gracefully', async () => {
      (SocialProviderAccountModel.findOne as jest.Mock).mockResolvedValue(null);

      await expect(
        syncService.triggerSync('org-1', 'nonexistent-acc', 'metrics')
      ).rejects.toThrow(/not found/i);
    });
  });
});
