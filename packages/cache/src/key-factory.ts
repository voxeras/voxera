export interface KeyContext {
  region?: string;
  organizationId: string;
  workspaceId?: string;
}

export class CacheKeyFactory {
  private static version = 'v1';

  public static create(context: KeyContext, entity: string, identifier?: string): string {
    const region = context.region || 'global';
    const org = context.organizationId;
    const ws = context.workspaceId || 'root';
    const id = identifier ? `:${identifier}` : '';

    return `voxera:${this.version}:${region}:${org}:${ws}:${entity}${id}`;
  }

  public static pattern(context: KeyContext, entity?: string): string {
    const region = context.region || 'global';
    const org = context.organizationId;
    const ws = context.workspaceId ? context.workspaceId : '*';
    const ent = entity ? `:${entity}:*` : ':*';

    return `voxera:${this.version}:${region}:${org}:${ws}${ent}`;
  }
}
