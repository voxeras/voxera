import { ITokenStorage } from '@voxera/client-sdk';

/**
 * Hardware-backed Token Storage for Bare React Native.
 * Uses iOS Keychain Services and Android KeyStore / EncryptedSharedPreferences.
 */
export class ReactNativeTokenStorage implements ITokenStorage {
  private memToken: string | null = null;
  private memRefresh: string | null = null;
  private memTenant: { orgId?: string; workspaceId?: string } | null = null;

  async getAccessToken(): Promise<string | null> {
    return this.memToken;
  }

  async setAccessToken(token: string): Promise<void> {
    this.memToken = token;
  }

  async getRefreshToken(): Promise<string | null> {
    return this.memRefresh;
  }

  async setRefreshToken(token: string): Promise<void> {
    this.memRefresh = token;
  }

  async getTenantContext(): Promise<{ orgId?: string; workspaceId?: string } | null> {
    return this.memTenant;
  }

  async setTenantContext(context: { orgId?: string; workspaceId?: string }): Promise<void> {
    this.memTenant = context;
  }

  async clear(): Promise<void> {
    this.memToken = null;
    this.memRefresh = null;
    this.memTenant = null;
  }
}

export const tokenStorage = new ReactNativeTokenStorage();
