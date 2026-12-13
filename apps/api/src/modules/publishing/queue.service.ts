import { PublicationModel } from '@voxera/db/models/publication.model';
import { WorkspaceModel } from '@voxera/db/models/workspace.model';
import { publicationSchedulerService } from './publication-scheduler.service';
import type { TenantContext } from '@voxera/types';
import type { IPublicationDocument } from '@voxera/db/models/publication.model';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function zonedParts(date: Date, timeZone: string) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone,
      weekday: 'short',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(date)
      .map((part) => [part.type, part.value])
  );
  return {
    weekday: WEEKDAYS.indexOf(parts.weekday),
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    hour: Number(parts.hour),
    minute: Number(parts.minute),
  };
}

function zonedDateTime(timeZone: string, year: number, month: number, day: number, hour: number, minute: number) {
  const guess = new Date(Date.UTC(year, month - 1, day, hour, minute));
  const parts = zonedParts(guess, timeZone);
  const seen = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute);
  const wanted = Date.UTC(year, month - 1, day, hour, minute);
  return new Date(guess.getTime() + (wanted - seen));
}

function queueTenant(organizationId: string, workspaceId: string, userId: string): TenantContext {
  return {
    userId,
    email: '',
    organizationId,
    workspaceId,
    orgRole: 'admin',
    workspaceRole: 'manager',
    permissions: [],
    requestId: `queue_${Date.now()}`,
  };
}

export async function fillQueueSlots() {
  const workspaces = await WorkspaceModel.find({
    deletedAt: null,
    'settings.queueSlots.0': { $exists: true },
  });
  let filled = 0;
  const now = new Date();
  for (const workspace of workspaces) {
    const timeZone = workspace.settings?.timezone || 'UTC';
    const today = zonedParts(now, timeZone);
    const slots = workspace.settings?.queueSlots || [];
    for (const slot of slots) {
      if (slot.paused || slot.weekday !== today.weekday || !/^\d{2}:\d{2}$/.test(slot.time || '')) continue;
      const [hour, minute] = slot.time.split(':').map(Number);
      const slotAt = zonedDateTime(timeZone, today.year, today.month, today.day, hour, minute);
      if (now < slotAt) continue;
      const slotEnd = new Date(slotAt.getTime() + 60 * 60 * 1000);
      const taken = await PublicationModel.exists({
        organizationId: workspace.organizationId,
        workspaceId: workspace._id.toString(),
        status: 'scheduled',
        deletedAt: null,
        scheduledAtUtc: { $gte: slotAt, $lt: slotEnd },
      });
      if (taken) continue;
      const evergreen = await PublicationModel.findOne({
        organizationId: workspace.organizationId,
        workspaceId: workspace._id.toString(),
        status: { $in: ['valid', 'approved', 'ready'] },
        'publicationMetadata.queue': 'evergreen',
        deletedAt: null,
      }).sort({ createdAt: 1 });
      if (!evergreen) continue;
      try {
        await publicationSchedulerService.schedulePublication(
          evergreen.createdBy,
          queueTenant(workspace.organizationId, workspace._id.toString(), evergreen.createdBy),
          evergreen._id.toString(),
          { scheduledAt: slotAt, timezone: timeZone }
        );
        await PublicationModel.updateOne(
          { _id: evergreen._id },
          { $set: { 'publicationMetadata.queue': null } }
        );
        filled += 1;
      } catch {
        continue;
      }
    }
  }
  return { filled };
}

export async function continueRecurringPublication(publication: {
  organizationId: string;
  workspaceId: string;
  contentItemId: string;
  socialProviderAccountId: string;
  provider: IPublicationDocument['provider'];
  targetType?: IPublicationDocument['targetType'];
  content?: IPublicationDocument['content'];
  mediaAssetIds?: string[];
  thread?: IPublicationDocument['thread'];
  providerOptions?: IPublicationDocument['providerOptions'];
  validation?: IPublicationDocument['validation'];
  publicationMetadata?: Record<string, unknown>;
  timezone?: string | null;
  publishedAt?: Date | null;
  createdBy: string;
}) {
  const meta = publication.publicationMetadata || {};
  const days = Number(meta.repeatDays || 0);
  if (meta.queue !== 'recurring' || days < 1) return;
  const nextAt = new Date((publication.publishedAt || new Date()).getTime() + days * 24 * 60 * 60 * 1000);
  const copy = await PublicationModel.create({
    organizationId: publication.organizationId,
    workspaceId: publication.workspaceId,
    contentItemId: publication.contentItemId,
    socialProviderAccountId: publication.socialProviderAccountId,
    provider: publication.provider,
    targetType: publication.targetType || 'post',
    status: 'valid',
    content: publication.content || { text: '', hashtags: [] },
    mediaAssetIds: publication.mediaAssetIds || [],
    thread: publication.thread || [],
    providerOptions: publication.providerOptions || {},
    validation: publication.validation || { isValid: true, validatedAt: new Date(), errors: [], warnings: [] },
    publicationMetadata: { queue: 'recurring', repeatDays: days },
    timezone: publication.timezone || 'UTC',
    createdBy: publication.createdBy,
    updatedBy: publication.createdBy,
  });
  await publicationSchedulerService.schedulePublication(
    publication.createdBy,
    queueTenant(publication.organizationId, publication.workspaceId, publication.createdBy),
    copy._id.toString(),
    { scheduledAt: nextAt, timezone: publication.timezone || 'UTC' }
  );
}
