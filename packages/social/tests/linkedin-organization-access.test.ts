import { LinkedInProviderAdapter, LINKEDIN_ORGANIZATION_SCOPES } from '../src/providers/linkedin/linkedin.adapter';

const base = { clientId: 'c', clientSecret: 's', redirectUri: 'https://api/cb' };
const scopesOf = (url: string) => new URL(url).searchParams.get('scope')!.split(' ');

describe('LinkedIn company Page access', () => {
  it('asks only for member scopes until LinkedIn approves the app', async () => {
    const adapter = new LinkedInProviderAdapter(base);
    const scopes = scopesOf(await adapter.getAuthorizationUrl({ state: 's' } as never));
    expect(scopes).toContain('w_member_social');
    for (const s of LINKEDIN_ORGANIZATION_SCOPES) expect(scopes).not.toContain(s);
  });

  it('adds company Page scopes once organization access is switched on', async () => {
    const adapter = new LinkedInProviderAdapter({ ...base, additionalSettings: { organizationAccess: true } });
    const scopes = scopesOf(await adapter.getAuthorizationUrl({ state: 's' } as never));
    expect(scopes).toEqual(expect.arrayContaining(LINKEDIN_ORGANIZATION_SCOPES));
  });

  it('discovers administered Pages with their real names and logos', async () => {
    const adapter = new LinkedInProviderAdapter({ ...base, additionalSettings: { organizationAccess: true } });
    global.fetch = jest.fn(async (url: string) => {
      if (url.includes('/userinfo')) return { ok: true, json: async () => ({ sub: 'p1', name: 'Pat', picture: null }) };
      if (url.includes('organizationalEntityAcls')) return { ok: true, json: async () => ({ elements: [{ organizationalTarget: 'urn:li:organization:42', role: 'ADMINISTRATOR' }] }) };
      if (url.includes('/organizations/42')) {
        return {
          ok: true,
          json: async () => ({
            localizedName: 'Acme Inc',
            vanityName: 'acme',
            logoV2: { 'original~': { elements: [{ identifiers: [{ identifier: 'https://media/logo.png' }] }] } },
          }),
        };
      }
      return { ok: true, json: async () => ({}) };
    }) as never;
    const result = await adapter.discoverAccounts({ credentials: { accessToken: 't', credentialType: 'oauth2_user_token' } } as never);
    const page = result.accounts.find((a) => a.providerAccountType === 'linkedin_organization');
    expect(page).toMatchObject({ providerAccountId: '42', displayName: 'Acme Inc', username: 'acme', profilePictureUrl: 'https://media/logo.png' });
  });
});
