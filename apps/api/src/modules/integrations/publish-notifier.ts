import { IntegrationModel } from '../../database/models/integration.model';
import { SocialProviderAccountModel } from '../../database/models/social-provider-account.model';
import { ApprovalRequestModel } from '../../database/models/approval-request.model';
import { ContentItemModel } from '../../database/models/content-item.model';
import type { IPublicationDocument } from '../../database/models/publication.model';
import { decryptIntegrationSecret, parseSlackDestination } from './integrations.service';
import { clientLinkService } from '../approvals/client-link.service';
import { config } from '../../config/index';

const TIMEOUT_MS = 8000;

export async function notifyPublicationStatus(
  publication: IPublicationDocument,
  status: 'live' | 'failed',
  error?: string
) {
  const integrations = await IntegrationModel.find({
    organizationId: publication.organizationId,
    workspaceId: publication.workspaceId,
    enabled: true,
    deletedAt: null,
    credentialsEncrypted: { $nin: [null, ''] },
  });
  if (integrations.length === 0) return;

  const account = await SocialProviderAccountModel.findById(publication.socialProviderAccountId).lean();
  const accountName = account?.displayName || account?.username || 'connected account';
  const caption = (publication.content?.text || '').replace(/\s+/g, ' ').trim().slice(0, 180);
  const url = publication.providerPublicationUrl || '';
  const sentence =
    status === 'live'
      ? `Voxera: ${publication.provider} post is live on ${accountName}.${caption ? ` ${caption}` : ''}${url ? ` ${url}` : ''}`
      : `Voxera: ${publication.provider} post failed on ${accountName}.${error ? ` ${error}` : ''}${caption ? ` ${caption}` : ''}`;
  const event = {
    event: status === 'live' ? 'publication.live' : 'publication.failed',
    status,
    provider: publication.provider,
    accountName,
    text: caption,
    url: url || null,
    error: error || null,
    publishedAt: publication.publishedAt ? new Date(publication.publishedAt).toISOString() : new Date().toISOString(),
  };

  await Promise.all(
    integrations.map(async (integration) => {
      try {
        const secret = decryptIntegrationSecret(integration.credentialsEncrypted || '');
        if (!eventAllowed(integration.config, event.event as string)) return;
        await deliver(integration.integrationId, secret, sentence, event);
        integration.config = {
          ...(integration.config || {}),
          lastDeliveryAt: new Date().toISOString(),
          lastDeliveryError: null,
        };
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Delivery failed';
        integration.config = {
          ...(integration.config || {}),
          lastDeliveryAt: new Date().toISOString(),
          lastDeliveryError: message.slice(0, 300),
        };
      }
      integration.markModified('config');
      await integration.save();
    })
  );
}

async function deliver(
  integrationId: string,
  secret: string,
  sentence: string,
  event: Record<string, unknown>
) {
  if (integrationId === 'int-slack') {
    await postJson(parseSlackDestination(secret).url, { text: sentence });
    return;
  }
  if (integrationId === 'int-teams') {
    const title =
      event.status === 'live'
        ? 'Post is live'
        : event.status === 'failed'
          ? 'Post failed'
          : typeof event.title === 'string'
            ? event.title
            : 'Voxera';
    await postJson(secret, {
      '@type': 'MessageCard',
      '@context': 'https://schema.org/extensions',
      summary: sentence,
      themeColor: event.status === 'failed' ? 'E01E5A' : event.status === 'live' ? '2EB67D' : '4F46E5',
      title,
      text: sentence,
    });
    return;
  }
  if (integrationId === 'int-hubspot') {
    const response = await fetch('https://api.hubapi.com/crm/v3/objects/notes', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${secret}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        properties: {
          hs_timestamp: String(Date.now()),
          hs_note_body: sentence,
        },
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) {
      const body = (await response.text()).slice(0, 180);
      throw new Error(`HubSpot returned ${response.status}${body ? `: ${body}` : ''}`);
    }
    return;
  }
  if (integrationId === 'int-discord') {
    await postJson(secret, { content: sentence });
    return;
  }
  if (integrationId === 'int-zapier' || integrationId === 'int-canva' || integrationId === 'int-webhook') {
    await postJson(secret, event);
  }
}

export async function deliverIntegrationEvent(
  integration: { integrationId: string; credentialsEncrypted?: string | null; config?: Record<string, unknown> | null },
  sentence: string,
  event: Record<string, unknown>
) {
  const secret = decryptIntegrationSecret(integration.credentialsEncrypted || '');
  if (!eventAllowed(integration.config, String(event.event || ''))) {
    throw new Error('This destination is not subscribed to that event.');
  }
  await deliver(integration.integrationId, secret, sentence, event);
}

function eventAllowed(config: Record<string, unknown> | null | undefined, eventName: string) {
  const events = Array.isArray(config?.events) ? (config?.events as string[]) : null;
  if (!events || events.length === 0) return true;
  return events.includes(eventName);
}

export async function notifyInboxComment(input: {
  organizationId: string;
  workspaceId: string;
  provider: string;
  text: string;
}) {
  const sentence = `New ${input.provider} comment: ${input.text.replace(/\s+/g, ' ').trim().slice(0, 180)}`;
  await fanOut(input.organizationId, input.workspaceId, ['int-slack', 'int-teams'], (integrationId, secret) =>
    deliver(integrationId, secret, sentence, {
      event: 'inbox.comment',
      title: 'New comment',
      provider: input.provider,
      text: input.text,
    })
  , 'inbox.comment');
}

export async function notifyListeningSpike(input: {
  organizationId: string;
  workspaceId: string;
  sentence: string;
}) {
  await fanOut(input.organizationId, input.workspaceId, null, (integrationId, secret) =>
    deliver(integrationId, secret, input.sentence, {
      event: 'listening.spike',
      title: 'Listening spike',
      text: input.sentence,
    })
  , 'listening.spike');
}

export async function remindPendingApprovals() {
  const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const requests = await ApprovalRequestModel.find({
    status: 'pending',
    deletedAt: null,
    requestedAt: { $lte: cutoff },
    $or: [{ lastRemindedAt: null }, { lastRemindedAt: { $lte: cutoff } }, { lastRemindedAt: { $exists: false } }],
  }).limit(50);

  let reminded = 0;
  for (const request of requests) {
    const content = await ContentItemModel.findById(request.contentItemId).lean();
    const snapshot = (content?.metadata || {}) as { text?: string };
    await notifyApprovalRequest({
      organizationId: request.organizationId,
      workspaceId: request.workspaceId,
      requestId: request._id.toString(),
      title: content?.title || 'Post',
      text: snapshot.text || content?.notes || '',
      chatOnly: true,
      lead: 'Still waiting for approval',
    });
    request.set('lastRemindedAt', new Date());
    await request.save();
    reminded += 1;
  }
  return { reminded };
}

export async function notifyApprovalRequest(input: {
  organizationId: string;
  workspaceId: string;
  requestId: string;
  title: string;
  text: string;
  chatOnly?: boolean;
  lead?: string;
}) {
  const link = await clientLinkService.createLink(input.organizationId, input.requestId);
  const reviewUrl = `${config.appUrl || ''}/approve/${link.token}`;
  const sentence = `${input.lead || 'Approval needed'}: ${input.title}. ${input.text.replace(/\s+/g, ' ').trim().slice(0, 180)} ${reviewUrl}`.trim();
  const integrations = await IntegrationModel.find({
    organizationId: input.organizationId,
    workspaceId: input.workspaceId,
    enabled: true,
    deletedAt: null,
    credentialsEncrypted: { $nin: [null, ''] },
  });
  await Promise.all(
    integrations.map(async (integration) => {
      try {
        if (
          input.chatOnly &&
          integration.integrationId !== 'int-slack' &&
          integration.integrationId !== 'int-teams'
        ) {
          return;
        }
        const secret = decryptIntegrationSecret(integration.credentialsEncrypted || '');
        if (integration.integrationId === 'int-slack') {
          const destination = parseSlackDestination(secret);
          await postJson(destination.url, {
            text: sentence,
            blocks: [
              { type: 'section', text: { type: 'mrkdwn', text: sentence } },
              {
                type: 'actions',
                elements: [
                  {
                    type: 'button',
                    text: { type: 'plain_text', text: 'Approve' },
                    style: 'primary',
                    action_id: 'btn_approve_post',
                    value: JSON.stringify({
                      token: link.token,
                      organizationId: input.organizationId,
                      action: 'approved',
                    }),
                  },
                  {
                    type: 'button',
                    text: { type: 'plain_text', text: 'Request changes' },
                    action_id: 'btn_request_changes',
                    value: JSON.stringify({
                      token: link.token,
                      organizationId: input.organizationId,
                      action: 'changes_requested',
                    }),
                  },
                ],
              },
            ],
          });
        } else if (integration.integrationId === 'int-teams') {
          await postJson(secret, {
            '@type': 'MessageCard',
            '@context': 'https://schema.org/extensions',
            summary: 'Approval needed',
            themeColor: '4F46E5',
            title: 'Approval needed',
            text: sentence,
            potentialAction: [
              {
                '@type': 'OpenUri',
                name: 'Review',
                targets: [{ os: 'default', uri: reviewUrl }],
              },
            ],
          });
        } else if (integration.integrationId === 'int-hubspot') {
          await deliver(integration.integrationId, secret, sentence, {});
        } else {
          await postJson(secret, {
            event: 'approval.requested',
            status: 'pending',
            title: input.title,
            text: input.text,
            url: reviewUrl,
            error: null,
            publishedAt: new Date().toISOString(),
          });
        }
        integration.config = {
          ...(integration.config || {}),
          lastDeliveryAt: new Date().toISOString(),
          lastDeliveryError: null,
        };
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Delivery failed';
        integration.config = {
          ...(integration.config || {}),
          lastDeliveryAt: new Date().toISOString(),
          lastDeliveryError: message.slice(0, 300),
        };
      }
      integration.markModified('config');
      await integration.save();
    })
  );
}

async function fanOut(
  organizationId: string,
  workspaceId: string,
  integrationIds: string[] | null,
  send: (integrationId: string, secret: string) => Promise<void>,
  eventName?: string
) {
  const integrations = await IntegrationModel.find({
    organizationId,
    workspaceId,
    ...(integrationIds ? { integrationId: { $in: integrationIds } } : {}),
    enabled: true,
    deletedAt: null,
    credentialsEncrypted: { $nin: [null, ''] },
  });
  await Promise.all(
    integrations.map(async (integration) => {
      try {
        if (eventName && !eventAllowed(integration.config, eventName)) return;
        const secret = decryptIntegrationSecret(integration.credentialsEncrypted || '');
        await send(integration.integrationId, secret);
        integration.config = {
          ...(integration.config || {}),
          lastDeliveryAt: new Date().toISOString(),
          lastDeliveryError: null,
        };
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Delivery failed';
        integration.config = {
          ...(integration.config || {}),
          lastDeliveryAt: new Date().toISOString(),
          lastDeliveryError: message.slice(0, 300),
        };
      }
      integration.markModified('config');
      await integration.save();
    })
  );
}

async function postJson(url: string, body: unknown) {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) {
    throw new Error(`Destination returned ${response.status}`);
  }
}
