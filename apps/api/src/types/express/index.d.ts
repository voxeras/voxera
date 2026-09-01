import type { AuthenticatedUser, TenantContext } from '@voxera/types';

declare global {
  namespace Express {
    export interface Request {
      id: string;
      user?: AuthenticatedUser;
      sessionId?: string;
      tenantContext?: TenantContext;
    }
  }
}

export {};
