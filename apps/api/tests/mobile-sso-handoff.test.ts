import crypto from 'crypto';
import request from 'supertest';
import { createApp } from '../src/app';
import { MobileAuthHandoffModel } from '@voxera/db/models/mobile-auth-handoff.model';
import { completeHandoff, exchangeHandoff, startHandoff } from '../src/modules/enterprise-identity/mobile-handoff';
import { enterpriseSsoService } from '../src/modules/enterprise-identity/enterprise-sso.service';
import { encryptionService } from '../src/common/services/encryption.service';

const app = createApp();
const relay = (payload: Record<string, string>) => JSON.stringify({ organizationId: 'org1', state: 's', ...payload });

describe('mobile SSO handoff', () => {
  beforeEach(() => jest.restoreAllMocks());

  it('stores only a hash of the secret', async () => {
    const create = jest.spyOn(MobileAuthHandoffModel, 'create').mockResolvedValue({} as never);
    const { handoffId, secret } = await startHandoff();
    const doc = create.mock.calls[0]![0] as { handoffId: string; secretHash: string };
    expect(doc.handoffId).toBe(handoffId);
    expect(doc.secretHash).toBe(crypto.createHash('sha256').update(secret).digest('hex'));
    expect(JSON.stringify(doc)).not.toContain(secret);
  });

  it('hands tokens over only for the right secret, once', async () => {
    const tokens = { accessToken: 'acc', refreshToken: 'ref' };
    const stored = { encryptedTokens: JSON.stringify(encryptionService.encrypt(JSON.stringify(tokens))) };
    const find = jest.spyOn(MobileAuthHandoffModel, 'findOneAndUpdate').mockResolvedValueOnce(stored as never).mockResolvedValueOnce(null as never);
    const id = 'h'.repeat(24);
    expect(await exchangeHandoff(id, 's'.repeat(40))).toEqual(tokens);
    const filter = find.mock.calls[0]![0] as Record<string, unknown>;
    expect(filter).toMatchObject({ handoffId: id, status: 'ready', secretHash: crypto.createHash('sha256').update('s'.repeat(40)).digest('hex') });
    expect(find.mock.calls[0]![1]).toMatchObject({ status: 'used', encryptedTokens: null });
    await expect(exchangeHandoff(id, 's'.repeat(40))).rejects.toThrow(/expired or was already used/);
  });

  it('rejects malformed handoff ids without touching the database', async () => {
    const find = jest.spyOn(MobileAuthHandoffModel, 'findOneAndUpdate');
    await expect(exchangeHandoff('../../etc', 'x'.repeat(40))).rejects.toThrow(/invalid/);
    expect(find).not.toHaveBeenCalled();
    expect(await completeHandoff('bad id', { accessToken: 'a', refreshToken: 'r' })).toBe(false);
  });

  it('SSO callback sends the app a handoff id, never tokens', async () => {
    jest.spyOn(enterpriseSsoService, 'handleCallback').mockResolvedValue({ user: {} as never, accessToken: 'SECRET_ACCESS', refreshToken: 'SECRET_REFRESH' });
    jest.spyOn(MobileAuthHandoffModel, 'findOneAndUpdate').mockResolvedValue({ handoffId: 'x' } as never);
    const handoffId = 'abcdefghijklmnopqrstuvwx';
    const res = await request(app).post('/api/v1/enterprise/sso/callback').type('form').send({ SAMLResponse: 'x', RelayState: relay({ appReturn: '1', handoffId }) }).expect(302);
    expect(res.headers.location).toBe(`voxera://auth?handoff=${handoffId}`);
    expect(res.headers.location).not.toContain('SECRET');
  });

  it('refuses old-style app logins that would put tokens in the URL', async () => {
    const callback = jest.spyOn(enterpriseSsoService, 'handleCallback');
    const res = await request(app).post('/api/v1/enterprise/sso/callback').type('form').send({ SAMLResponse: 'x', RelayState: relay({ appReturn: '1' }) }).expect(302);
    expect(res.headers.location).toMatch(/^voxera:\/\/auth\?error=/);
    expect(callback).not.toHaveBeenCalled();
  });

  it('ignores appReturn smuggled in the request body or query', async () => {
    jest.spyOn(enterpriseSsoService, 'handleCallback').mockResolvedValue({ user: {} as never, accessToken: 'A', refreshToken: 'R' });
    const res = await request(app).post('/api/v1/enterprise/sso/callback?appReturn=1').type('form').send({ SAMLResponse: 'x', appReturn: '1' }).expect(200);
    expect(res.headers.location).toBeUndefined();
  });

  it('returns errors instead of hanging when the organization is unknown', async () => {
    jest.spyOn(enterpriseSsoService, 'initiateLogin').mockRejectedValue(Object.assign(new Error('Organization not found'), { statusCode: 404, isOperational: true }));
    jest.spyOn(MobileAuthHandoffModel, 'create').mockResolvedValue({} as never);
    await request(app).post('/api/v1/enterprise/sso/mobile/start').send({ organizationSlug: 'nope' }).expect(404);
  });
});
