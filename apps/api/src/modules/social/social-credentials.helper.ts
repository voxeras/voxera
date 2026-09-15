import { SocialProviderCredentialModel } from '../../database/models/social-provider-credential.model';
import { encryptionService } from '../../common/services/encryption.service';
import type { RawCredentials } from '@voxera/social';

export async function loadDecryptedCredentials(
  socialProviderAccountId: string,
  organizationId: string
): Promise<RawCredentials | null> {
  const credentialDoc = await SocialProviderCredentialModel.findOne({
    socialProviderAccountId,
    organizationId,
  });
  if (!credentialDoc) return null;

  const accessToken = encryptionService.decrypt(credentialDoc.encryptedValue);
  const refreshToken = (credentialDoc.tokenMetadata as any)?.encryptedRefreshToken
    ? encryptionService.decrypt((credentialDoc.tokenMetadata as any).encryptedRefreshToken)
    : undefined;

  return {
    accessToken,
    refreshToken,
    credentialType: credentialDoc.credentialType,
    scopes: credentialDoc.scopes,
    expiresAt: credentialDoc.expiresAt || undefined,
  };
}
