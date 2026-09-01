export interface ITokenStorage {
  getAccessToken(): Promise<string | null>;
  setAccessToken(token: string): Promise<void>;
  getRefreshToken?(): Promise<string | null>;
  setRefreshToken?(token: string): Promise<void>;
  getTenantContext?(): Promise<{ orgId?: string; workspaceId?: string } | null>;
  setTenantContext?(context: { orgId?: string; workspaceId?: string }): Promise<void>;
  clear(): Promise<void>;
}

export class MemoryTokenStorage implements ITokenStorage {
  private accessToken: string | null = null;
  private refreshToken: string | null = null;
  private tenantContext: { orgId?: string; workspaceId?: string } | null = null;

  async getAccessToken(): Promise<string | null> {
    return this.accessToken;
  }

  async setAccessToken(token: string): Promise<void> {
    this.accessToken = token;
  }

  async getRefreshToken(): Promise<string | null> {
    return this.refreshToken;
  }

  async setRefreshToken(token: string): Promise<void> {
    this.refreshToken = token;
  }

  async getTenantContext(): Promise<{ orgId?: string; workspaceId?: string } | null> {
    return this.tenantContext;
  }

  async setTenantContext(context: { orgId?: string; workspaceId?: string }): Promise<void> {
    this.tenantContext = context;
  }

  async clear(): Promise<void> {
    this.accessToken = null;
    this.refreshToken = null;
    this.tenantContext = null;
  }
}
