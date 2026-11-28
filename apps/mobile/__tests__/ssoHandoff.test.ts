jest.mock('../src/services/api', () => ({ getApiBase: () => 'https://api.test' }));

import { _setPendingForTests, exchangeSsoHandoff, parseHandoffUrl, startSsoSignIn } from '../src/services/ssoHandoff';

const ok = (data: unknown) => ({ ok: true, json: async () => ({ success: true, data }) });

describe('SSO handoff links', () => {
  beforeEach(() => _setPendingForTests(null));

  it('accepts only handoff ids and error messages, never tokens', () => {
    expect(parseHandoffUrl('voxera://auth?handoff=abcdefghijklmnopqrstuv')).toEqual({ handoff: 'abcdefghijklmnopqrstuv' });
    expect(parseHandoffUrl('voxera://auth?error=Expired%20link')).toEqual({ error: 'Expired link' });
    expect(parseHandoffUrl('voxera://auth?access=attacker.jwt&refresh=x')).toBeNull();
    expect(parseHandoffUrl('voxera://auth?handoff=short')).toBeNull();
    expect(parseHandoffUrl('voxera://approvals/1')).toBeNull();
  });

  it('ignores a handoff this app did not start (an attacker’s link)', async () => {
    global.fetch = jest.fn() as never;
    await startSsoSignInWith('mine-mine-mine-mine-mine');
    expect(await exchangeSsoHandoff('attacker-attacker-attacker')).toBeNull();
    expect((global.fetch as jest.Mock).mock.calls).toHaveLength(1); // only the start call
  });

  it('exchanges its own handoff once, sending the secret it kept', async () => {
    await startSsoSignInWith('mine-mine-mine-mine-mine');
    (global.fetch as jest.Mock).mockResolvedValueOnce(ok({ accessToken: 'a', refreshToken: 'r' }));
    expect(await exchangeSsoHandoff('mine-mine-mine-mine-mine')).toEqual({ accessToken: 'a', refreshToken: 'r' });
    const [url, init] = (global.fetch as jest.Mock).mock.calls[1];
    expect(url).toBe('https://api.test/api/v1/enterprise/sso/mobile/exchange');
    expect(JSON.parse(init.body)).toEqual({ handoffId: 'mine-mine-mine-mine-mine', secret: 'kept-secret-kept-secret' });
    expect(await exchangeSsoHandoff('mine-mine-mine-mine-mine')).toBeNull();
  });

  it('forgets a sign-in after 10 minutes', async () => {
    await startSsoSignInWith('mine-mine-mine-mine-mine');
    expect(await exchangeSsoHandoff('mine-mine-mine-mine-mine', Date.now() + 11 * 60_000)).toBeNull();
  });
});

async function startSsoSignInWith(handoffId: string) {
  global.fetch = jest.fn().mockResolvedValueOnce(ok({ loginUrl: 'https://idp.test/login', handoffId, secret: 'kept-secret-kept-secret' })) as never;
  expect(await startSsoSignIn('acme')).toBe('https://idp.test/login');
}
