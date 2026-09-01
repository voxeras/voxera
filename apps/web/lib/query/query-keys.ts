export const queryKeys = {
  auth: {
    me: ['auth', 'me'] as const,
    sessions: ['auth', 'sessions'] as const,
  },
  organizations: {
    all: ['organizations'] as const,
    detail: (orgId: string) => ['organizations', orgId] as const,
    members: (orgId: string) => ['organizations', orgId, 'members'] as const,
    invitations: (orgId: string) => ['organizations', orgId, 'invitations'] as const,
  },
  workspaces: {
    all: (orgId: string) => ['organizations', orgId, 'workspaces'] as const,
    detail: (orgId: string, wsId: string) => ['organizations', orgId, 'workspaces', wsId] as const,
    members: (orgId: string, wsId: string) => ['organizations', orgId, 'workspaces', wsId, 'members'] as const,
  },
  social: {
    providers: ['social', 'providers'] as const,
    accounts: (orgId: string) => ['organizations', orgId, 'social-accounts'] as const,
    accountDetail: (orgId: string, accId: string) => ['organizations', orgId, 'social-accounts', accId] as const,
    connections: (orgId: string, wsId: string) => ['organizations', orgId, 'workspaces', wsId, 'social-connections'] as const,
  },
  content: {
    list: (orgId: string, wsId: string, filters?: Record<string, unknown>) =>
      ['organizations', orgId, 'workspaces', wsId, 'content', filters] as const,
    detail: (orgId: string, wsId: string, contentId: string) =>
      ['organizations', orgId, 'workspaces', wsId, 'content', contentId] as const,
    versions: (orgId: string, wsId: string, contentId: string) =>
      ['organizations', orgId, 'workspaces', wsId, 'content', contentId, 'versions'] as const,
  },
  media: {
    list: (orgId: string, wsId: string, filters?: Record<string, unknown>) =>
      ['organizations', orgId, 'workspaces', wsId, 'media', filters] as const,
    detail: (orgId: string, wsId: string, mediaId: string) =>
      ['organizations', orgId, 'workspaces', wsId, 'media', mediaId] as const,
  },
  approvals: {
    workflows: (orgId: string) => ['organizations', orgId, 'approval-workflows'] as const,
    requests: (orgId: string, wsId: string, filters?: Record<string, unknown>) =>
      ['organizations', orgId, 'workspaces', wsId, 'approval-requests', filters] as const,
    requestDetail: (orgId: string, wsId: string, reqId: string) =>
      ['organizations', orgId, 'workspaces', wsId, 'approval-requests', reqId] as const,
  },
  publications: {
    list: (orgId: string, wsId: string, filters?: Record<string, unknown>) =>
      ['organizations', orgId, 'workspaces', wsId, 'publications', filters] as const,
    detail: (orgId: string, wsId: string, pubId: string) =>
      ['organizations', orgId, 'workspaces', wsId, 'publications', pubId] as const,
    attempts: (orgId: string, wsId: string, pubId: string) =>
      ['organizations', orgId, 'workspaces', wsId, 'publications', pubId, 'attempts'] as const,
  },
  calendar: {
    view: (orgId: string, wsId: string, range: { from: string; to: string; provider?: string; status?: string }) =>
      ['organizations', orgId, 'workspaces', wsId, 'calendar', range] as const,
  },
  analytics: {
    overview: (orgId: string, wsId: string, params: Record<string, unknown>) =>
      ['organizations', orgId, 'workspaces', wsId, 'analytics', 'overview', params] as const,
    social: (orgId: string, wsId: string, params: Record<string, unknown>) =>
      ['organizations', orgId, 'workspaces', wsId, 'analytics', 'social', params] as const,
    content: (orgId: string, wsId: string, params: Record<string, unknown>) =>
      ['organizations', orgId, 'workspaces', wsId, 'analytics', 'content', params] as const,
    audience: (orgId: string, wsId: string, params: Record<string, unknown>) =>
      ['organizations', orgId, 'workspaces', wsId, 'analytics', 'audience', params] as const,
    report: (orgId: string, wsId: string, reportId: string) =>
      ['organizations', orgId, 'workspaces', wsId, 'analytics', 'reports', reportId] as const,
  },
  inbox: {
    list: (orgId: string, wsId: string, filters?: Record<string, unknown>) =>
      ['organizations', orgId, 'workspaces', wsId, 'inbox', 'conversations', filters] as const,
    detail: (orgId: string, wsId: string, convId: string) =>
      ['organizations', orgId, 'workspaces', wsId, 'inbox', 'conversations', convId] as const,
    messages: (orgId: string, wsId: string, convId: string) =>
      ['organizations', orgId, 'workspaces', wsId, 'inbox', 'conversations', convId, 'messages'] as const,
    savedReplies: (orgId: string, wsId: string) =>
      ['organizations', orgId, 'workspaces', wsId, 'inbox', 'saved-replies'] as const,
  },
  notifications: {
    all: ['notifications'] as const,
    unreadCount: ['notifications', 'unread-count'] as const,
  },
  search: {
    global: (orgId: string, wsId: string, query: string, category?: string) =>
      ['organizations', orgId, 'workspaces', wsId, 'search', query, category] as const,
  },
  reports: {
    list: (orgId: string, wsId: string) =>
      ['organizations', orgId, 'workspaces', wsId, 'reports'] as const,
    detail: (orgId: string, wsId: string, reportId: string) =>
      ['organizations', orgId, 'workspaces', wsId, 'reports', reportId] as const,
  },
  automations: {
    list: (orgId: string, wsId: string) =>
      ['organizations', orgId, 'workspaces', wsId, 'automations'] as const,
    detail: (orgId: string, wsId: string, autoId: string) =>
      ['organizations', orgId, 'workspaces', wsId, 'automations', autoId] as const,
    runs: (orgId: string, wsId: string, autoId: string) =>
      ['organizations', orgId, 'workspaces', wsId, 'automations', autoId, 'runs'] as const,
  },
  listening: {
    streams: (orgId: string, wsId: string) =>
      ['organizations', orgId, 'workspaces', wsId, 'listening', 'streams'] as const,
    streamDetail: (orgId: string, wsId: string, streamId: string) =>
      ['organizations', orgId, 'workspaces', wsId, 'listening', 'streams', streamId] as const,
    feed: (orgId: string, wsId: string, streamId?: string) =>
      ['organizations', orgId, 'workspaces', wsId, 'listening', 'feed', streamId] as const,
    alerts: (orgId: string, wsId: string) =>
      ['organizations', orgId, 'workspaces', wsId, 'listening', 'alerts'] as const,
  },
  audit: {
    list: (orgId: string, filters?: Record<string, unknown>) =>
      ['organizations', orgId, 'audit-logs', filters] as const,
    detail: (orgId: string, eventId: string) =>
      ['organizations', orgId, 'audit-logs', eventId] as const,
  },
  integrations: {
    list: (orgId: string, wsId: string) =>
      ['organizations', orgId, 'workspaces', wsId, 'integrations'] as const,
  },
  developer: {
    apiKeys: (orgId: string) => ['organizations', orgId, 'developer', 'api-keys'] as const,
    webhooks: (orgId: string) => ['organizations', orgId, 'developer', 'webhooks'] as const,
    webhookLogs: (orgId: string, webhookId: string) =>
      ['organizations', orgId, 'developer', 'webhooks', webhookId, 'logs'] as const,
  },
  billing: {
    subscription: (orgId: string) => ['organizations', orgId, 'billing', 'subscription'] as const,
    usage: (orgId: string) => ['organizations', orgId, 'billing', 'usage'] as const,
    invoices: (orgId: string) => ['organizations', orgId, 'billing', 'invoices'] as const,
  },
};
