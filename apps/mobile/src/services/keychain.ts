import AsyncStorage from '@react-native-async-storage/async-storage';
import { ITokenStorage } from '@voxera/client-sdk';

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
    const [access, refresh, tenant, workspace] = await Promise.all([
      AsyncStorage.getItem(ACCESS),
      AsyncStorage.getItem(REFRESH),
      AsyncStorage.getItem(TENANT),
      AsyncStorage.getItem(WORKSPACE),
    ]);
    this.memToken = access;
    this.memRefresh = refresh;
    this.memTenant = tenant ? JSON.parse(tenant) : null;
    this.memWorkspace = workspace ? JSON.parse(workspace) : null;
    this.loaded = true;
  }

  async getAccessToken(): Promise<string | null> {
    await this.load();
    return this.memToken;
  }

  async setAccessToken(token: string): Promise<void> {
    this.memToken = token;
    this.loaded = true;
    await AsyncStorage.setItem(ACCESS, token);
  }

  async getRefreshToken(): Promise<string | null> {
    await this.load();
    return this.memRefresh;
  }

  async setRefreshToken(token: string): Promise<void> {
    this.memRefresh = token;
    await AsyncStorage.setItem(REFRESH, token);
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
    await AsyncStorage.multiRemove([ACCESS, REFRESH, TENANT, WORKSPACE]);
  }
}

export const tokenStorage = new ReactNativeTokenStorage();
