import { SlackBotService } from '../src/modules/integrations/slack-bot.service';
import { TeamsBotService } from '../src/modules/integrations/teams-bot.service';
import { VoxeraClient, MemoryTokenStorage } from '@voxera/client-sdk';
import { PublicationModel } from '../src/database/models/publication.model';
import { ApprovalRequestModel } from '../src/database/models/approval-request.model';
import { AuditLogModel } from '../src/database/models/audit-log.model';

jest.mock('../src/database/models/publication.model', () => ({
  PublicationModel: {
    updateMany: jest.fn().mockResolvedValue({ modifiedCount: 8 }),
    find: jest.fn().mockReturnValue({
      sort: jest.fn().mockReturnValue({
        limit: jest.fn().mockResolvedValue([
          {
            provider: 'twitter',
            scheduledAt: new Date(),
          },
        ]),
      }),
    }),
  },
}));

jest.mock('../src/database/models/approval-request.model', () => ({
  ApprovalRequestModel: {
    findByIdAndUpdate: jest.fn().mockResolvedValue({ _id: 'req-1', status: 'approved' }),
  },
}));

jest.mock('../src/database/models/audit-log.model', () => ({
  AuditLogModel: {
    create: jest.fn().mockResolvedValue({ _id: 'audit_mock_1' }),
  },
}));

describe('Phase 12: Companion Platforms (Mobile SDK, Browser Extension & Slack/Teams Bots)', () => {
  const slackBot = new SlackBotService();
  const teamsBot = new TeamsBotService();

  describe('Slack Bot Integration', () => {
    it('generates rich Block Kit cards for post approval requests', () => {
      const card = slackBot.buildApprovalBlockKitCard({
        requestId: 'req_123',
        organizationName: 'Acme Corp',
        workspaceName: 'Marketing Team',
        authorName: 'Sarah Jenkins',
        postText: 'Excited to announce our new Q3 social media performance analytics engine! 🚀',
        scheduledAt: '2026-09-05T15:00:00.000Z',
        platforms: ['LinkedIn', 'Twitter'],
      });

      expect(card.text).toContain('Sarah Jenkins');
      expect(card.blocks.length).toBeGreaterThanOrEqual(3);

      const actionBlock = card.blocks.find((b) => b.type === 'actions');
      expect(actionBlock).toBeDefined();
      expect(actionBlock.elements.some((el: any) => el.action_id === 'btn_approve_post')).toBe(true);
      expect(actionBlock.elements.some((el: any) => el.action_id === 'btn_reject_post')).toBe(true);
    });

    it('generates crisis alert cards with emergency kill-switch button', () => {
      const card = slackBot.buildCrisisAlertCard({
        organizationName: 'Acme Corp',
        organizationId: 'org_123',
        sentimentScore: 0.85,
        sampleTrigger: 'Sudden spike in negative tweets about billing',
      });

      expect(card.text).toContain('Negative Sentiment Alert');
      const actionBlock = card.blocks.find((b) => b.type === 'actions');
      expect(actionBlock.elements[0].action_id).toBe('btn_crisis_pause_all');
    });

    it('handles /voxera pause-all slash command to trigger emergency kill switch', async () => {
      const response = await slackBot.handleSlashCommand({
        command: '/voxera',
        text: 'pause-all',
        userId: 'U12345',
        userName: 'sarah_admin',
        organizationId: 'org_123',
      });

      expect(response.text).toContain('Pause triggered by @sarah_admin');
      expect(response.text).toMatch(/scheduled and ready posts are paused/);
      expect(PublicationModel.updateMany).toHaveBeenCalled();
      expect(AuditLogModel.create).toHaveBeenCalled();
    });

    it('handles /voxera queue slash command to view upcoming posts', async () => {
      const response = await slackBot.handleSlashCommand({
        command: '/voxera',
        text: 'queue',
        userId: 'U12345',
        userName: 'sarah_admin',
        organizationId: 'org_123',
      });

      expect(response.text).toContain('Upcoming Scheduled Queue');
    });
  });

  describe('Microsoft Teams Bot Integration', () => {
    it('generates Adaptive Card 1.5 payload for post approvals', () => {
      const card = teamsBot.buildTeamsApprovalCard({
        requestId: 'req_123',
        organizationName: 'Acme Corp',
        workspaceName: 'Marketing Team',
        authorName: 'Sarah Jenkins',
        postText: 'New product update release notes.',
        scheduledAt: '2026-09-05T15:00:00.000Z',
        platforms: ['LinkedIn'],
      });

      expect(card.attachments[0].contentType).toBe('application/vnd.microsoft.card.adaptive');
      const content = card.attachments[0].content;
      expect(content.version).toBe('1.5');
      expect(content.actions.some((a: any) => a.title.includes('Approve'))).toBe(true);
    });
  });

  describe('Client SDK (Mobile & Extension Engine)', () => {
    it('persists and attaches JWT authentication and tenant context', async () => {
      const storage = new MemoryTokenStorage();
      await storage.setAccessToken('test_jwt_access_token');
      await storage.setTenantContext({ orgId: 'org_456', workspaceId: 'ws_789' });

      const client = new VoxeraClient({
        baseUrl: 'https://api.voxera.io',
        storage,
      });

      expect(client).toBeDefined();
      const token = await storage.getAccessToken();
      expect(token).toBe('test_jwt_access_token');
      const tenant = await storage.getTenantContext();
      expect(tenant?.orgId).toBe('org_456');
    });
  });
});
