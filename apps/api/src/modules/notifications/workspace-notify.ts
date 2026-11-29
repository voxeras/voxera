import { WorkspaceMembershipModel } from '@voxera/db/models/workspace-membership.model';
import { NotificationService, type CreateNotificationInput } from './notification.service';

const notifications = new NotificationService();

export async function notifyWorkspaceMembers(
  input: Omit<CreateNotificationInput, 'userId'> & { workspaceId: string }
) {
  const members = await WorkspaceMembershipModel.find({
    organizationId: input.organizationId,
    workspaceId: input.workspaceId,
  });
  await Promise.all(
    members.map((member) =>
      notifications
        .createAndPublish({
          organizationId: input.organizationId,
          userId: member.userId,
          category: input.category,
          title: input.title,
          message: input.message,
          deepLink: input.deepLink,
          metadata: { workspaceId: input.workspaceId, ...(input.metadata || {}) },
        })
        .catch(() => undefined)
    )
  );
}

export async function notifyUser(input: CreateNotificationInput) {
  await notifications.createAndPublish(input).catch(() => undefined);
}
