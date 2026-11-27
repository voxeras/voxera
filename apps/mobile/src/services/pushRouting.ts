/**
 * Where a push notification (or a voxera:// link) should take the user. Pure so it can be
 * unit tested without React Native.
 */
export type PushAction = 'approve' | 'reject';

export interface PushTarget {
  screen: 'approvals' | 'inbox-thread' | 'history' | 'notifications';
  id?: string;
  action?: PushAction;
  organizationId?: string;
  workspaceId?: string;
}

const LINK_SCREENS: Record<string, PushTarget['screen']> = {
  approvals: 'approvals',
  inbox: 'inbox-thread',
  history: 'history',
  notifications: 'notifications',
};

function actionOf(value: unknown): PushAction | undefined {
  return value === 'approve' || value === 'reject' ? value : undefined;
}

function text(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

/** Parses voxera://approvals/<id>?action=approve, voxera://inbox/<id>, voxera://history/<id>. */
export function targetFromUrl(url: string | null | undefined): PushTarget | null {
  if (!url) return null;
  const match = /^voxera:\/\/([a-z-]+)(?:\/([^?#]*))?(?:\?([^#]*))?/i.exec(url.trim());
  if (!match) return null;
  const screen = LINK_SCREENS[match[1].toLowerCase()];
  if (!screen) return null;
  const params: Record<string, string> = {};
  for (const pair of (match[3] || '').split('&')) {
    if (!pair) continue;
    const [key, value = ''] = pair.split('=');
    try {
      params[decodeURIComponent(key)] = decodeURIComponent(value.replace(/\+/g, ' '));
    } catch {
      // ignore malformed pairs
    }
  }
  let id: string | undefined;
  try {
    id = text(decodeURIComponent(match[2] || '').split('/')[0]);
  } catch {
    id = undefined;
  }
  if (screen === 'inbox-thread' && !id) return null;
  const target: PushTarget = { screen };
  if (id) target.id = id;
  const action = screen === 'approvals' && id ? actionOf(params.action) : undefined;
  if (action) target.action = action;
  if (text(params.organizationId)) target.organizationId = text(params.organizationId);
  if (text(params.workspaceId)) target.workspaceId = text(params.workspaceId);
  return target;
}

/** Maps the FCM data payload sent by the API (push.service.ts) to a target. */
export function targetFromData(data: Record<string, unknown> | null | undefined, action?: string): PushTarget | null {
  if (!data) return null;
  const tenant = {
    ...(text(data.organizationId) ? { organizationId: text(data.organizationId) } : {}),
    ...(text(data.workspaceId) ? { workspaceId: text(data.workspaceId) } : {}),
  };
  const approval = text(data.approvalRequestId);
  if (approval) {
    const act = actionOf(action);
    return { screen: 'approvals', id: approval, ...(act ? { action: act } : {}), ...tenant };
  }
  const conversation = text(data.conversationId);
  if (conversation) return { screen: 'inbox-thread', id: conversation, ...tenant };
  const publication = text(data.publicationId);
  if (publication) return { screen: 'history', id: publication, ...tenant };
  const fromLink = targetFromUrl(text(data.link));
  if (fromLink) return { ...fromLink, ...tenant };
  return data.category ? { screen: 'notifications', ...tenant } : null;
}
