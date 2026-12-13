import type { RawCredentials } from '@voxera/social';
import { SocialProviderAccountModel } from '@voxera/db/models/social-provider-account.model';
import { SocialProviderCredentialModel } from '@voxera/db/models/social-provider-credential.model';
import { encryptionService } from '../../common/services/encryption.service';
import { loadDecryptedCredentials } from './social-credentials.helper';
import { providerRegistry } from './provider-registry.service';
import { NotFoundError } from '../../common/errors/not-found-error';
import { BadRequestError } from '../../common/errors/bad-request-error';
import type { SocialProviderType } from '@voxera/types';

export function hasScope(credentials: RawCredentials, fragment: string): boolean {
  return (credentials.scopes || []).some((scope) => scope.includes(fragment));
}

export async function loadStudioSession(params: {
  organizationId: string;
  accountId: string;
  provider: string | string[];
  missingMessage?: string;
}) {
  const providers = (Array.isArray(params.provider) ? params.provider : [params.provider]) as SocialProviderType[];
  const account = await SocialProviderAccountModel.findOne({
    _id: params.accountId,
    organizationId: params.organizationId,
    provider: { $in: providers },
    deletedAt: null,
  });
  if (!account || account.status === 'disconnected') {
    throw new NotFoundError('Connected account not found');
  }

  const credentialDoc = await SocialProviderCredentialModel.findOne({
    socialProviderAccountId: params.accountId,
    organizationId: params.organizationId,
  });
  const missing = params.missingMessage || 'Account credentials are missing. Reconnect the account.';
  if (!credentialDoc) throw new BadRequestError(missing);

  let credentials = await loadDecryptedCredentials(params.accountId, params.organizationId);
  if (!credentials?.accessToken) throw new BadRequestError(missing);

  const expiresAt = credentialDoc.expiresAt?.getTime();
  const registryProvider = account.provider === 'twitter' ? 'x' : account.provider;
  if (expiresAt && expiresAt - Date.now() < 300000 && credentials.refreshToken) {
    const adapter = providerRegistry.get(registryProvider as any);
    const refreshed = await adapter.refreshCredentials(credentials);
    credentials = {
      ...credentials,
      ...refreshed,
      scopes: refreshed.scopes || credentials.scopes,
      refreshToken: refreshed.refreshToken || credentials.refreshToken,
    };
    credentialDoc.encryptedValue = encryptionService.encrypt(refreshed.accessToken);
    if (refreshed.refreshToken) {
      credentialDoc.tokenMetadata = {
        ...(credentialDoc.tokenMetadata || {}),
        encryptedRefreshToken: encryptionService.encrypt(refreshed.refreshToken),
      };
    }
    credentialDoc.expiresAt = refreshed.expiresAt || null;
    credentialDoc.lastRefreshedAt = new Date();
    credentialDoc.status = 'active';
    await credentialDoc.save();
  }

  return { account, credentials };
}
