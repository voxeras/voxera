import { InboxSettingsModel, type IInboxSettingsDocument } from '@voxera/db/models/inbox-settings.model';
import { InboxService } from '../inbox/inbox.service';

export const AUTOMATION_ACTOR = { id: 'automation', name: 'Voxera automation' };

export async function getInboxSettings(organizationId: string, workspaceId: string): Promise<IInboxSettingsDocument> {
  return InboxSettingsModel.findOneAndUpdate({ workspaceId }, { $setOnInsert: { organizationId, workspaceId } }, { upsert: true, returnDocument: 'after' });
}

/** Adds the "automated" footer so customers can tell a person didn't write it. */
export function withFooter(text: string, footer: string) {
  const f = footer.trim();
  return f ? `${text.trim()}\n\n${f}` : text.trim();
}

/** Sends an automated reply. Never marks the conversation as answered by the team. */
export async function sendAutomatedReply(organizationId: string, workspaceId: string, conversationId: string, text: string, quickReplies?: string[]) {
  const settings = await getInboxSettings(organizationId, workspaceId);
  return new InboxService().sendMessage(organizationId, workspaceId, conversationId, AUTOMATION_ACTOR, { content: withFooter(text, settings.automatedFooter) }, { automated: true, quickReplies });
}

