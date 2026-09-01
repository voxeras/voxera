// Permission and role type definitions

export type Resource =
  | 'organizations'
  | 'workspaces'
  | 'members'
  | 'teams'
  | 'social_accounts'
  | 'content'
  | 'publications'
  | 'publishing'
  | 'inbox'
  | 'analytics'
  | 'listening'
  | 'reports'
  | 'media'
  | 'billing'
  | 'settings'
  | 'audit_logs'
  | 'approval_workflows'
  | 'approvals'
  | 'ai';

export type Action =
  | 'create'
  | 'read'
  | 'update'
  | 'delete'
  | 'publish'
  | 'schedule'
  | 'cancel'
  | 'retry'
  | 'read_attempts'
  | 'approve'
  | 'reject'
  | 'manage'
  | 'archive'
  | 'restore'
  | 'submit'
  | 'validate'
  | 'upload'
  | 'request';

/** Permission string in resource:action format. Supports wildcards: '*:*', 'content:*' */
export type Permission = `${Resource}:${Action}` | `${Resource}:*` | '*:*' | string;

export interface RoleDefinition {
  name: string;
  slug: string;
  description: string;
  permissions: string[];
  isSystem: boolean;
  scope: 'organization' | 'workspace';
}
