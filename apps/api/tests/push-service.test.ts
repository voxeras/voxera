import crypto from 'crypto';
import { config } from '../src/config/index';
import { NotificationDeviceModel } from '@voxera/db/models/notification-device.model';
import {
  APPROVAL_CATEGORY,
  buildMessage,
  mobileLinkFor,
  resetPushCache,
  sendPushToUser,
} from '../src/modules/notifications/push.service';

const { privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
const serviceAccount = {
  project_id: 'voxera-test',
  client_email: 'push@voxera-test.iam.gserviceaccount.com',
  private_key: privateKey.export({ type: 'pkcs8', format: 'pem' }).toString(),
};

function setAccount(value?: string) {
  (config as any).firebase = { serviceAccountJson: value };
  resetPushCache();
}

describe('push.service (FCM HTTP v1)', () => {
  const realFetch = global.fetch;
  afterEach(() => {
    global.fetch = realFetch;
    jest.restoreAllMocks();
    setAccount(undefined);
  });

  it('does nothing when FIREBASE_SERVICE_ACCOUNT_JSON is unset', async () => {
    setAccount(undefined);
    const find = jest.spyOn(NotificationDeviceModel, 'find');
    global.fetch = jest.fn() as any;
    const result = await sendPushToUser('u1', { title: 'Hi', body: 'There' });
    expect(result.sent).toBe(0);
    expect(find).not.toHaveBeenCalled();
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('ignores a malformed service account', async () => {
    setAccount('{not json');
    global.fetch = jest.fn() as any;
    expect((await sendPushToUser('u1', { title: 'Hi', body: 'There' })).sent).toBe(0);
  });

  it('builds deep links for approvals, conversations and posts', () => {
    expect(mobileLinkFor('approval', { approvalRequestId: 'a1' })).toBe('voxera://approvals/a1');
    expect(mobileLinkFor('inbox', { conversationId: 'c1' })).toBe('voxera://inbox/c1');
    expect(mobileLinkFor('publication', { publicationId: 'p1' })).toBe('voxera://history/p1');
    expect(mobileLinkFor('system', {})).toBe('voxera://notifications');
  });

  it('sends approvals data-only on Android with the iOS action category', () => {
    const message = buildMessage('tok', {
      title: 'Approval needed',
      body: 'Post',
      category: 'approval',
      organizationId: 'o1',
      metadata: { approvalRequestId: 'a1', workspaceId: 'w1' },
    }) as any;
    expect(message.notification).toBeUndefined();
    expect(message.apns.payload.aps.category).toBe(APPROVAL_CATEGORY);
    expect(message.data).toMatchObject({ approvalRequestId: 'a1', workspaceId: 'w1', organizationId: 'o1', link: 'voxera://approvals/a1' });
    for (const value of Object.values(message.data)) expect(typeof value).toBe('string');
  });

  it('sends other notifications with a visible notification on the default channel', () => {
    const message = buildMessage('tok', { title: 'Post failed', body: 'x', category: 'publication', metadata: { publicationId: 'p1' } }) as any;
    expect(message.notification).toEqual({ title: 'Post failed', body: 'x' });
    expect(message.android.notification.channel_id).toBe('voxera-default');
    expect(message.apns.payload.aps.category).toBeUndefined();
  });

  it('signs a service-account JWT, sends per device and drops dead tokens', async () => {
    setAccount(JSON.stringify(serviceAccount));
    jest.spyOn(NotificationDeviceModel, 'find').mockResolvedValue([{ token: 'good-token-123' }, { token: 'dead-token-456' }] as any);
    const deleteOne = jest.spyOn(NotificationDeviceModel, 'deleteOne').mockResolvedValue({} as any);
    const calls: Array<{ url: string; init: any }> = [];
    global.fetch = jest.fn(async (url: string, init: any) => {
      calls.push({ url, init });
      if (url.includes('oauth2')) return { json: async () => ({ access_token: 'ya29.test', expires_in: 3600 }) } as any;
      const body = JSON.parse(init.body);
      if (body.message.token === 'dead-token-456') {
        return { ok: false, status: 404, text: async () => '{"error":{"status":"NOT_FOUND","details":[{"errorCode":"UNREGISTERED"}]}}' } as any;
      }
      return { ok: true, status: 200, text: async () => '{}' } as any;
    }) as any;

    const result = await sendPushToUser('u1', { title: 'Hi', body: 'There', category: 'inbox', metadata: { conversationId: 'c1' } });

    expect(result.sent).toBe(1);
    const token = calls.find((call) => call.url.includes('oauth2'))!;
    const assertion = decodeURIComponent(String(token.init.body).split('assertion=')[1]);
    const [header, claim, signature] = assertion.split('.');
    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${header}.${claim}`);
    expect(verifier.verify(serviceAccount.private_key, signature, 'base64url')).toBe(true);
    expect(JSON.parse(Buffer.from(claim, 'base64url').toString()).scope).toBe('https://www.googleapis.com/auth/firebase.messaging');
    const sends = calls.filter((call) => call.url.includes('/v1/projects/voxera-test/messages:send'));
    expect(sends).toHaveLength(2);
    expect(sends[0].init.headers.Authorization).toBe('Bearer ya29.test');
    expect(deleteOne).toHaveBeenCalledWith({ token: 'dead-token-456' });
  });
});
