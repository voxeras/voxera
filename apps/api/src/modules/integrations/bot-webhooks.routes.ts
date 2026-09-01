import { Router, Request, Response } from 'express';
import { SlackBotService } from './slack-bot.service';
import { TeamsBotService } from './teams-bot.service';

const router: Router = Router();
const slackBot = new SlackBotService();
const teamsBot = new TeamsBotService();

/**
 * POST /api/v1/integrations/slack/commands
 * Receives incoming Slack Slash commands (/voxera).
 */
router.post('/slack/commands', async (req: Request, res: Response) => {
  try {
    const { command, text, user_id, user_name } = req.body;
    const orgId = (req.headers['x-organization-id'] as string) || 'default_org';

    const result = await slackBot.handleSlashCommand({
      command: command || '/voxera',
      text: text || '',
      userId: user_id || 'U12345',
      userName: user_name || 'user',
      organizationId: orgId,
    });

    return res.status(200).json(result);
  } catch (err: any) {
    return res.status(200).json({ text: `❌ Error handling command: ${err.message}` });
  }
});

/**
 * POST /api/v1/integrations/slack/interactive
 * Handles button clicks and modal submissions from Slack Block Kit cards.
 */
router.post('/slack/interactive', async (req: Request, res: Response) => {
  try {
    const payload = typeof req.body.payload === 'string' ? JSON.parse(req.body.payload) : req.body;
    const response = await slackBot.handleInteractiveAction(payload);
    return res.status(200).json(response);
  } catch (err: any) {
    return res.status(200).json({ text: `❌ Error processing interaction: ${err.message}` });
  }
});

/**
 * POST /api/v1/integrations/teams/messages
 * Receives Microsoft Teams Bot Framework messages and Adaptive Card submissions.
 */
router.post('/teams/messages', async (req: Request, res: Response) => {
  try {
    const activity = req.body;
    if (activity.value?.action === 'approve') {
      return res.status(200).json({
        type: 'message',
        text: '✅ *Post Approved successfully via Microsoft Teams!*',
      });
    }

    if (activity.type === 'message' && activity.text?.includes('approve-preview')) {
      const card = teamsBot.buildTeamsApprovalCard({
        requestId: 'req_sample',
        organizationName: 'Acme Corp',
        workspaceName: 'Marketing',
        authorName: 'Sarah Jenkins',
        postText: 'Sample post to review',
        scheduledAt: new Date().toISOString(),
        platforms: ['LinkedIn'],
      });
      return res.status(200).json(card);
    }

    return res.status(200).json({ type: 'message', text: 'Received by Voxera Bot' });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

export default router;
