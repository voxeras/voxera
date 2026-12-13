import crypto from 'crypto';
import { config } from '../../config/index';
import { NotificationDeviceModel } from '@voxera/db/models/notification-device.model';
import { noteVendorResult, recordVendorUsage, vendorState } from '../../common/vendors';

/**
 * Push delivery through Firebase Cloud Messaging HTTP v1. Credentials come from the
 * service-account key file in FIREBASE_SERVICE_ACCOUNT_JSON; when it is unset, push is a no-op.
 */

interface ServiceAccount {
  project_id: string;
  client_email: string;
  private_key: string;
}

export interface PushPayload {
  title: string;
  body: string;
  category?: string;
  notificationId?: string;
  organizationId?: string;
  metadata?: Record<string, unknown>;
}

/** iOS notification category that carries the Approve / Reject actions (registered by the app). */
export const APPROVAL_CATEGORY = 'VOXERA_APPROVAL';
export const ANDROID_CHANNEL_ID = 'voxera-default';

let cachedAccount: ServiceAccount | null | undefined;
let cachedToken: { value: string; expiresAt: number } | null = null;

export function serviceAccount(): ServiceAccount | null {
  if (cachedAccount !== undefined) return cachedAccount;
  const raw = config.firebase?.serviceAccountJson;
  cachedAccount = null;
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<ServiceAccount>;
    if (parsed.project_id && parsed.client_email && parsed.private_key) {
      cachedAccount = {
        project_id: parsed.project_id,
        client_email: parsed.client_email,
        private_key: parsed.private_key.replace(/\\n/g, '\n'),
      };
    }
  } catch {
    cachedAccount = null;
  }
  return cachedAccount;
}

/** Test hook: forget cached credentials and access token. */
export function resetPushCache() {
  cachedAccount = undefined;
  cachedToken = null;
}

async function googleAccessToken(account: ServiceAccount) {
  const now = Math.floor(Date.now() / 1000);
  if (cachedToken && cachedToken.expiresAt - 60 > now) return cachedToken.value;
  const header = Buffer.from(JSON.stringify({ alg: 'RS256', typ: 'JWT' })).toString('base64url');
  const claim = Buffer.from(
    JSON.stringify({
      iss: account.client_email,
      scope: 'https://www.googleapis.com/auth/firebase.messaging',
      aud: 'https://oauth2.googleapis.com/token',
      iat: now,
      exp: now + 3600,
    })
  ).toString('base64url');
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(`${header}.${claim}`);
  const assertion = `${header}.${claim}.${signer.sign(account.private_key, 'base64url')}`;
  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: `grant_type=${encodeURIComponent('urn:ietf:params:oauth:grant-type:jwt-bearer')}&assertion=${assertion}`,
  });
  const data = (await response.json()) as { access_token?: string; expires_in?: number };
  if (!data.access_token) throw new Error('FCM did not return an access token.');
  cachedToken = { value: data.access_token, expiresAt: now + (data.expires_in || 3600) };
  return data.access_token;
}

const str = (value: unknown) => (typeof value === 'string' && value ? value : undefined);

/** App deep link for a notification: the approval, the conversation or the post. */
export function mobileLinkFor(category: string | undefined, metadata: Record<string, unknown> = {}) {
  const approval = str(metadata.approvalRequestId);
  const conversation = str(metadata.conversationId);
  const publication = str(metadata.publicationId);
  if (category === 'approval' && approval) return `voxera://approvals/${approval}`;
  if (category === 'inbox' && conversation) return `voxera://inbox/${conversation}`;
  if (category === 'publication' && publication) return `voxera://history/${publication}`;
  return 'voxera://notifications';
}

/** Builds one FCM HTTP v1 message. FCM data values must all be strings. */
export function buildMessage(token: string, payload: PushPayload) {
  const metadata = payload.metadata || {};
  const data: Record<string, string> = { title: payload.title, body: payload.body, link: mobileLinkFor(payload.category, metadata) };
  const extras: Record<string, unknown> = {
    category: payload.category,
    notificationId: payload.notificationId,
    organizationId: payload.organizationId,
    workspaceId: metadata.workspaceId,
    approvalRequestId: metadata.approvalRequestId,
    conversationId: metadata.conversationId,
    publicationId: metadata.publicationId,
  };
  for (const [key, value] of Object.entries(extras)) {
    if (str(value)) data[key] = value as string;
  }
  const isApproval = payload.category === 'approval' && Boolean(data.approvalRequestId);
  const aps: Record<string, unknown> = { alert: { title: payload.title, body: payload.body }, sound: 'default' };
  if (isApproval) aps.category = APPROVAL_CATEGORY;
  if (isApproval) {
    // Data-only on Android so the app's messaging service can draw Approve / Reject buttons.
    return { token, data, android: { priority: 'HIGH' }, apns: { payload: { aps } } };
  }
  return {
    token,
    notification: { title: payload.title, body: payload.body },
    data,
    android: { priority: 'HIGH', notification: { channel_id: ANDROID_CHANNEL_ID } },
    apns: { payload: { aps } },
  };
}

function isDeadToken(status: number, body: string) {
  return status === 404 || /UNREGISTERED|registration-token-not-registered/.test(body) ||
    (status === 400 && /INVALID_ARGUMENT/.test(body) && /token/i.test(body));
}

export async function registerDevice(userId: string, token: string, platform: string) {
  const normalized = token.trim();
  if (normalized.length < 10) throw new Error('A device token from the phone is required.');
  if (platform !== 'ios' && platform !== 'android') throw new Error('Platform must be ios or android.');
  const device = await NotificationDeviceModel.findOneAndUpdate(
    { token: normalized },
    { $set: { userId, token: normalized, platform } },
    { upsert: true, returnDocument: 'after' }
  );
  return { id: device._id.toString(), platform: device.platform };
}

export async function sendPushToUser(userId: string, payload: PushPayload) {
  const account = serviceAccount();
  if (!account) return { sent: 0, reason: 'FCM is not configured.' };
  const devices = await NotificationDeviceModel.find({ userId });
  const tokens = devices.map((device) => device.token).filter(Boolean);
  if (!tokens.length) return { sent: 0, reason: 'No device token is registered.' };
  const state = await vendorState('firebase');
  if (!state.active) return { sent: 0, reason: 'Push notifications are switched off in the admin console.' };
  const access = await googleAccessToken(account);
  let sent = 0;
  const started = Date.now();
  await Promise.all(
    tokens.map(async (token) => {
      const response = await fetch(`https://fcm.googleapis.com/v1/projects/${account.project_id}/messages:send`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${access}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: buildMessage(token, payload) }),
      });
      if (response.ok) {
        sent += 1;
        return;
      }
      if (response.status >= 500 || response.status === 429) noteVendorResult('firebase', false);
      const text = await response.text().catch(() => '');
      if (isDeadToken(response.status, text)) {
        await NotificationDeviceModel.deleteOne({ token }).catch(() => undefined);
      }
    })
  );
  if (sent) noteVendorResult('firebase', true);
  await recordVendorUsage('firebase', null, { units: { push: tokens.length }, outcomes: { push_delivered: sent }, ok: sent > 0 || !tokens.length, latencyMs: Date.now() - started });
  return { sent };
}
