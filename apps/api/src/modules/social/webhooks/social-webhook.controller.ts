import { Request, Response } from 'express';
import { BaseController } from '../../../common/base/base-controller';
import { socialWebhookService } from './social-webhook.service';

export class SocialWebhookController extends BaseController {
  /**
   * GET /api/v1/webhooks/:provider — Challenge verification endpoint
   */
  async verify(req: Request, res: Response) {
    const { provider } = req.params;
    const result = await socialWebhookService.handleVerification(provider, {
      headers: req.headers as any,
      rawBody: (req as any).rawBody || '',
      query: req.query as any,
    });

    if (result.challengeResponse !== undefined) {
      return res.status(200).send(String(result.challengeResponse));
    }

    if (!result.isValid) {
      return res.status(400).send(result.error || 'Webhook verification failed');
    }

    return res.status(200).json({ status: 'ok' });
  }

  /**
   * POST /api/v1/webhooks/:provider — Incoming webhook event receiver
   */
  async receive(req: Request, res: Response) {
    const { provider } = req.params;
    const rawBody = (req as any).rawBody || JSON.stringify(req.body);

    const result = await socialWebhookService.handlePayload(
      provider,
      {
        headers: req.headers as any,
        rawBody,
        query: req.query as any,
      },
      req.body
    );

    return res.status(200).json({ status: 'received', ...result });
  }
}

export const socialWebhookController = new SocialWebhookController();
