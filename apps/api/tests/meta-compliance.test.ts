import request from 'supertest';
import { createApp } from '../src/app';
import { buildSignedRequest, parseSignedRequest } from '../src/modules/meta-compliance/signed-request';
import { SocialProviderAccountModel } from '@voxera/db/models/social-provider-account.model';
import { SocialProviderCredentialModel } from '@voxera/db/models/social-provider-credential.model';
import { SocialAccountConnectionModel } from '@voxera/db/models/social-account-connection.model';
import { SocialConversationModel } from '@voxera/db/models/social-conversation.model';
import { SocialMessageModel } from '@voxera/db/models/social-message.model';
import { PlatformDataRequestModel } from '@voxera/db/models/platform-data-request.model';
import { ReviewModel } from '@voxera/db/models/review.model';
import { mockQuery } from './setup/mock-query';

const SECRET = 'meta-app-secret-for-tests';
const app = createApp();

beforeAll(() => {
  process.env.META_CLIENT_SECRET = SECRET;
  process.env.WEB_URL = 'https://app.voxera.test';
});

beforeEach(() => {
  jest.restoreAllMocks();
  jest.spyOn(PlatformDataRequestModel, 'create').mockImplementation((async (doc: Record<string, unknown>) => doc) as never);
});

describe('signed_request', () => {
  it('accepts a request signed with any configured app secret', () => {
    const signed = buildSignedRequest({ user_id: '123' }, SECRET);
    expect(parseSignedRequest(signed, ['other', SECRET])?.user_id).toBe('123');
  });
  it('rejects a forged or tampered request', () => {
    const signed = buildSignedRequest({ user_id: '123' }, 'attacker-secret');
    expect(parseSignedRequest(signed, [SECRET])).toBeNull();
    const [sig] = buildSignedRequest({ user_id: '123' }, SECRET).split('.');
    const otherPayload = buildSignedRequest({ user_id: '999' }, SECRET).split('.')[1];
    expect(parseSignedRequest(`${sig}.${otherPayload}`, [SECRET])).toBeNull();
    expect(parseSignedRequest('garbage', [SECRET])).toBeNull();
  });
});

describe('Meta callbacks', () => {
  function stubAccounts(ids: string[]) {
    const find = jest.spyOn(SocialProviderAccountModel, 'find').mockResolvedValue(ids.map((id) => ({ _id: id })) as never);
    const update = jest.spyOn(SocialProviderAccountModel, 'updateMany').mockResolvedValue({} as never);
    const creds = jest.spyOn(SocialProviderCredentialModel, 'deleteMany').mockResolvedValue({} as never);
    return { find, update, creds };
  }

  it('refuses unsigned deletion requests', async () => {
    await request(app).post('/api/v1/meta/data-deletion').type('form').send({ signed_request: 'nope.nope' }).expect(400);
  });

  it('deletes Meta data for the person and returns the confirmation Meta expects', async () => {
    const { find, update, creds } = stubAccounts(['acc1', 'acc2']);
    jest.spyOn(SocialConversationModel, 'find').mockReturnValue(mockQuery([{ _id: 'conv1' }]));
    const msgs = jest.spyOn(SocialMessageModel, 'deleteMany').mockResolvedValue({} as never);
    const convs = jest.spyOn(SocialConversationModel, 'deleteMany').mockResolvedValue({} as never);
    const links = jest.spyOn(SocialAccountConnectionModel, 'deleteMany').mockResolvedValue({} as never);
    const reviews = jest.spyOn(ReviewModel, 'deleteMany').mockResolvedValue({} as never);

    const res = await request(app)
      .post('/api/v1/meta/data-deletion')
      .type('form')
      .send({ signed_request: buildSignedRequest({ user_id: 'fb-user-42' }, SECRET) })
      .expect(200);

    expect(res.body.confirmation_code).toMatch(/^[A-Za-z0-9_-]{6,}$/);
    expect(res.body.url).toBe(`https://app.voxera.test/data-deletion?code=${res.body.confirmation_code}`);
    const filter = find.mock.calls[0]![0] as { $or: Array<Record<string, string>> };
    expect(filter.$or).toContainEqual({ 'metadata.connectedByUserId': 'fb-user-42' });
    expect(creds).toHaveBeenCalledWith({ socialProviderAccountId: { $in: ['acc1', 'acc2'] } });
    expect(links).toHaveBeenCalled();
    expect(reviews).toHaveBeenCalledWith({ socialProviderAccountId: { $in: ['acc1', 'acc2'] } });
    expect(msgs).toHaveBeenCalledWith({ conversationId: { $in: ['conv1'] } });
    expect(convs).toHaveBeenCalled();
    expect(update.mock.calls[0]![1]).toMatchObject({ displayName: 'Deleted at owner request', profilePictureUrl: null, status: 'disconnected' });
    expect(PlatformDataRequestModel.create).toHaveBeenCalledWith(expect.objectContaining({ kind: 'deletion', accountsAffected: 2, status: 'completed' }));
  });

  it('still confirms when we hold no data for that person', async () => {
    stubAccounts([]);
    const res = await request(app).post('/api/v1/meta/data-deletion').type('form').send({ signed_request: buildSignedRequest({ user_id: 'stranger' }, SECRET) }).expect(200);
    expect(res.body.confirmation_code).toBeTruthy();
    expect(PlatformDataRequestModel.create).toHaveBeenCalledWith(expect.objectContaining({ status: 'no_data' }));
  });

  it('deauthorize drops tokens and disconnects without deleting content', async () => {
    const { update, creds } = stubAccounts(['acc1']);
    const convs = jest.spyOn(SocialConversationModel, 'deleteMany');
    await request(app).post('/api/v1/meta/deauthorize').type('form').send({ signed_request: buildSignedRequest({ user_id: 'fb-user-42' }, SECRET) }).expect(200);
    expect(creds).toHaveBeenCalled();
    expect(update.mock.calls[0]![1]).toMatchObject({ status: 'disconnected' });
    expect(convs).not.toHaveBeenCalled();
  });

  it('shows request status by confirmation code', async () => {
    jest.spyOn(PlatformDataRequestModel, 'findOne').mockReturnValue(mockQuery({ kind: 'deletion', status: 'completed' }));
    const res = await request(app).get('/api/v1/meta/data-deletion/abcDEF123').expect(200);
    expect(res.body.data).toEqual({ kind: 'deletion', status: 'completed' });
    await request(app).get('/api/v1/meta/data-deletion/%24bad').expect(400);
  });
});
