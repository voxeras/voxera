import { Router, Request, Response } from 'express';
import { SlackBotService } from './slack-bot.service';
import { IntegrationModel } from '../../database/models/integration.model';
import { decryptIntegrationSecret, parseSlackDestination } from './integrations.service';
import { clientLinkService } from '../approvals/client-link.service';

const router: Router = Router();
const slackBot = new SlackBotService();

async function slackOrganization(signature: string, timestamp: string, rawBody: string) {
  const integrations = await IntegrationModel.find({
    integrationId: 'int-slack',
    enabled: true,
    deletedAt: null,
    credentialsEncrypted: { $nin: [null, ''] },
  });
  for (const integration of integrations) {
    const destination = parseSlackDestination(decryptIntegrationSecret(integration.credentialsEncrypted || ''));
    if (!destination.signingSecret) continue;
    if (slackBot.verifySlackSignature(destination.signingSecret, signature, timestamp, rawBody)) {
      return integration.organizationId;
    }
  }
  return null;
}

function slackHeaders(req: Request) {
  return {
    signature: String(req.headers['x-slack-signature'] || ''),
    timestamp: String(req.headers['x-slack-request-timestamp'] || ''),
    rawBody: Buffer.isBuffer((req as any).rawBody) ? (req as any).rawBody.toString('utf8') : '',
  };
}

router.post('/slack/commands', async (req: Request, res: Response) => {
  try {
    const headers = slackHeaders(req);
    const organizationId = await slackOrganization(headers.signature, headers.timestamp, headers.rawBody);
    if (!organizationId) {
      return res.status(200).json({
        response_type: 'ephemeral',
        text: 'Save the Slack signing secret on the Integrations page before using /voxera.',
      });
    }
    const { command, text, user_id, user_name } = req.body;
    const result = await slackBot.handleSlashCommand({
      command: command || '/voxera',
      text: text || '',
      userId: user_id || 'slack-user',
      userName: user_name || 'user',
      organizationId,
    });
    return res.status(200).json(result);
  } catch (err: any) {
    return res.status(200).json({ text: `Error handling command: ${err.message}` });
  }
});

router.post('/slack/interactive', async (req: Request, res: Response) => {
  try {
    const headers = slackHeaders(req);
    const payload = typeof req.body.payload === 'string' ? JSON.parse(req.body.payload) : req.body;
    const action = payload.actions?.[0];
    const value = JSON.parse(action?.value || '{}');
    const organizationId =
      value.organizationId || (await slackOrganization(headers.signature, headers.timestamp, headers.rawBody));
    if (!organizationId) {
      return res.status(401).json({ text: 'This Slack action is not tied to a connected workspace.' });
    }
    const integration = await IntegrationModel.findOne({
      organizationId,
      integrationId: 'int-slack',
      enabled: true,
      deletedAt: null,
    });
    const destination = integration?.credentialsEncrypted
      ? parseSlackDestination(decryptIntegrationSecret(integration.credentialsEncrypted))
      : { url: '', signingSecret: '' };
    const verified =
      Boolean(destination.signingSecret) &&
      slackBot.verifySlackSignature(destination.signingSecret, headers.signature, headers.timestamp, headers.rawBody);
    if (!verified) {
      return res.status(401).json({ text: 'Slack signature could not be verified.' });
    }

    if (action?.action_id === 'btn_approve_post' || action?.action_id === 'btn_request_changes') {
      const decision = action.action_id === 'btn_approve_post' ? 'approved' : 'changes_requested';
      await clientLinkService.decide(value.token, decision, 'Decided from Slack');
      return res.status(200).json({
        replace_original: true,
        text: decision === 'approved' ? 'Approved.' : 'Changes requested.',
      });
    }

    const response = await slackBot.handleInteractiveAction(payload);
    return res.status(200).json(response);
  } catch (err: any) {
    return res.status(200).json({ text: `Error processing interaction: ${err.message}` });
  }
});

router.post('/teams/messages', async (_req: Request, res: Response) => {
  return res.status(501).json({
    type: 'message',
    text: 'Microsoft Teams commands are not available yet.',
  });
});

export default router;
