import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Keychain from 'react-native-keychain';
import { ITokenStorage } from '@voxera/client-sdk';

/** Login tokens live in the iOS Keychain / Android Keystore, never in plain AsyncStorage. */
const SECURE_SERVICE = 'com.voxera.mobile.session';
const SECURE_OPTIONS = {
  service: SECURE_SERVICE,
  // Readable after the first unlock (background refresh works), never synced to other devices.
  accessible: Keychain.ACCESSIBLE.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
};

type SecureTokens = { access: string | null; refresh: string | null };

async function readSecureTokens(): Promise<SecureTokens> {
  const entry = await Keychain.getGenericPassword({ service: SECURE_SERVICE });
  if (!entry) return { access: null, refresh: null };
  try {
    const parsed = JSON.parse(entry.password) as Partial<SecureTokens>;
    return { access: parsed.access ?? null, refresh: parsed.refresh ?? null };
  } catch {
    return { access: null, refresh: null };
  }
}

async function writeSecureTokens(tokens: SecureTokens): Promise<void> {
  if (!tokens.access && !tokens.refresh) {
    await Keychain.resetGenericPassword({ service: SECURE_SERVICE });
    return;
  }
  await Keychain.setGenericPassword('voxera', JSON.stringify(tokens), SECURE_OPTIONS);
}

const ACCESS = 'voxera.access';
const REFRESH = 'voxera.refresh';
const TENANT = 'voxera.tenant';
const WORKSPACE = 'voxera.workspace';

export interface WorkspaceChoice {
  orgId: string;
  orgName: string;
  workspaceId: string;
  workspaceName: string;
}

export class ReactNativeTokenStorage implements ITokenStorage {
  private memToken: string | null = null;
  private memRefresh: string | null = null;
  private memTenant: { orgId?: string; workspaceId?: string } | null = null;
  private memWorkspace: WorkspaceChoice | null = null;
  private loaded = false;

  async load(): Promise<void> {
    if (this.loaded) return;
    const [secure, legacyAccess, legacyRefresh, tenant, workspace] = await Promise.all([
      readSecureTokens(),
      AsyncStorage.getItem(ACCESS),
      AsyncStorage.getItem(REFRESH),
      AsyncStorage.getItem(TENANT),
      AsyncStorage.getItem(WORKSPACE),
    ]);
    // One-time migration: older builds kept tokens in plain AsyncStorage.
    if (legacyAccess || legacyRefresh) {
      const migrated = { access: secure.access ?? legacyAccess, refresh: secure.refresh ?? legacyRefresh };
      await writeSecureTokens(migrated);
      await AsyncStorage.multiRemove([ACCESS, REFRESH]);
      secure.access = migrated.access;
      secure.refresh = migrated.refresh;
    }
    this.memToken = secure.access;
    this.memRefresh = secure.refresh;
    this.memTenant = tenant ? JSON.parse(tenant) : null;
    this.memWorkspace = workspace ? JSON.parse(workspace) : null;
    this.loaded = true;
  }

  async getAccessToken(): Promise<string | null> {
    await this.load();
    return this.memToken;
  }

  async setAccessToken(token: string): Promise<void> {
    await this.load();
    this.memToken = token;
    await writeSecureTokens({ access: this.memToken, refresh: this.memRefresh });
  }

  async getRefreshToken(): Promise<string | null> {
    await this.load();
    return this.memRefresh;
  }

  async setRefreshToken(token: string): Promise<void> {
    await this.load();
    this.memRefresh = token;
    await writeSecureTokens({ access: this.memToken, refresh: this.memRefresh });
  }

  async getTenantContext(): Promise<{ orgId?: string; workspaceId?: string } | null> {
    await this.load();
    return this.memTenant;
  }

  async setTenantContext(context: { orgId?: string; workspaceId?: string }): Promise<void> {
    this.memTenant = context;
    await AsyncStorage.setItem(TENANT, JSON.stringify(context));
  }

  async getWorkspace(): Promise<WorkspaceChoice | null> {
    await this.load();
    return this.memWorkspace;
  }

  async setWorkspace(choice: WorkspaceChoice | null): Promise<void> {
    this.memWorkspace = choice;
    if (choice) {
      await AsyncStorage.setItem(WORKSPACE, JSON.stringify(choice));
      await this.setTenantContext({ orgId: choice.orgId, workspaceId: choice.workspaceId });
    } else {
      await AsyncStorage.removeItem(WORKSPACE);
    }
  }

  async clear(): Promise<void> {
    this.memToken = null;
    this.memRefresh = null;
    this.memTenant = null;
    this.memWorkspace = null;
    this.loaded = true;
    await Promise.all([
      writeSecureTokens({ access: null, refresh: null }),
      AsyncStorage.multiRemove([ACCESS, REFRESH, TENANT, WORKSPACE]),
    ]);
  }
}

export const tokenStorage = new ReactNativeTokenStorage();
