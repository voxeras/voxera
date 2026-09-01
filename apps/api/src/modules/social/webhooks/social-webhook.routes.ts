import { Router } from 'express';
import { socialWebhookController } from './social-webhook.controller';

const router = Router();

// GET /api/v1/webhooks/:provider — Webhook subscription challenge
router.get('/:provider', (req, res) => socialWebhookController.verify(req, res));

// POST /api/v1/webhooks/:provider — Incoming webhook events
router.post('/:provider', (req, res) => socialWebhookController.receive(req, res));

export const webhookRoutes: Router = router;
