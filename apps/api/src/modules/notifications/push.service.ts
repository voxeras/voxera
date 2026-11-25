import crypto from 'crypto';
import { config } from '../../config/index';
import { NotificationDeviceModel } from '../../database/models/notification-device.model';

async function sendWithServerKey(tokens: string[], title: string, body: string) {
  const response = await fetch('https://fcm.googleapis.com/fcm/send', {
    method: 'POST',
    headers: {
      Authorization: `key=${config.fcm.serverKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      registration_ids: tokens,
      notification: { title, body },
      data: { title, body },
    }),
  });
  if (!response.ok) {
    throw new Error(`FCM returned ${response.status}`);
  }
}

function fcmReady() {
  return Boolean(config.fcm.serverKey) || Boolean(config.fcm.projectId && config.fcm.clientEmail && config.fcm.privateKey);
}

async function googleAccessToken() {
  const now = Math.floor(Date.now() / 1000);
  const header = Buffer.from(JSON.stringify({ alg: 'RS256', typ: 'JWT' })).toString('base64url');
  const claim = Buffer.from(
    JSON.stringify({
      iss: config.fcm.clientEmail,
      scope: 'https://www.googleapis.com/auth/firebase.messaging',
      aud: 'https://oauth2.googleapis.com/token',
      iat: now,
      exp: now + 3600,
    })
  ).toString('base64url');
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(`${header}.${claim}`);
  const assertion = `${header}.${claim}.${signer.sign(config.fcm.privateKey as string, 'base64url')}`;
  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: `grant_type=${encodeURIComponent('urn:ietf:params:oauth:grant-type:jwt-bearer')}&assertion=${assertion}`,
  });
  const data = (await response.json()) as { access_token?: string };
  if (!data.access_token) throw new Error('FCM did not return an access token.');
  return data.access_token;
}

async function sendHttpV1(tokens: string[], title: string, body: string) {
  const access = await googleAccessToken();
  for (const token of tokens) {
    const response = await fetch(
      `https://fcm.googleapis.com/v1/projects/${config.fcm.projectId}/messages:send`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${access}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: { token, notification: { title, body } } }),
      }
    );
    if (!response.ok) throw new Error(`FCM returned ${response.status}`);
  }
}

export async function registerDevice(userId: string, token: string, platform: string) {
  const normalized = token.trim();
  if (normalized.length < 10) throw new Error('A device token from the phone is required.');
  if (platform !== 'ios' && platform !== 'android') throw new Error('Platform must be ios or android.');
  const device = await NotificationDeviceModel.findOneAndUpdate(
    { token: normalized },
    { $set: { userId, token: normalized, platform } },
    { upsert: true, new: true }
  );
  return { id: device._id.toString(), platform: device.platform };
}

export async function sendPushToUser(userId: string, title: string, body: string) {
  if (!fcmReady()) return { sent: false, reason: 'FCM is not configured.' };
  const devices = await NotificationDeviceModel.find({ userId });
  const tokens = devices.map((device) => device.token).filter(Boolean);
  if (!tokens.length) return { sent: false, reason: 'No device token is registered.' };
  if (config.fcm.serverKey) {
    await sendWithServerKey(tokens, title, body);
    return { sent: true };
  }
  await sendHttpV1(tokens, title, body);
  return { sent: true };
}
