import { ContentItemModel } from '../../database/models/content-item.model';
import { PublicationModel } from '../../database/models/publication.model';
import { contentService } from '../content/content.service';
import { publicationService } from '../publications/publication.service';
import { publicationSchedulerService } from './publication-scheduler.service';
import { BadRequestError } from '../../common/errors/bad-request-error';
import type { TenantContext } from '@voxera/types';
import type { ImportScheduleInput } from '@voxera/validation';

function zonedParts(date: Date, timeZone: string) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone,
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

function scheduledInstant(date: string, time: string, timeZone: string) {
  const [year, month, day] = date.split('-').map(Number);
  const [hour, minute] = time.split(':').map(Number);
  if ([year, month, day, hour, minute].some((value) => Number.isNaN(value))) {
    throw new BadRequestError('Date or time is not valid.');
  }
  try {
    Intl.DateTimeFormat('en-US', { timeZone }).format(new Date());
  } catch {
    throw new BadRequestError('Timezone is not recognized.');
  }
  return zonedDateTime(timeZone, year, month, day, hour, minute);
}

function errorMessage(error: unknown) {
  return error instanceof Error && error.message ? error.message : 'This row could not be scheduled.';
}

export async function importScheduledPosts(userId: string, tenant: TenantContext, input: ImportScheduleInput) {
  if (!tenant.workspaceId) throw new BadRequestError('Workspace context is required');
  let scheduled = 0;
  const errors: Array<{ row: number; message: string }> = [];

  for (let index = 0; index < input.rows.length; index += 1) {
    const row = input.rows[index];
    const rowNumber = index + 1;
    const text = row.text.trim();
    if (!text) {
      errors.push({ row: rowNumber, message: 'A caption is required.' });
      continue;
    }
    if (!row.accountId.trim()) {
      errors.push({ row: rowNumber, message: 'An account is required.' });
      continue;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(row.date) || !/^\d{2}:\d{2}$/.test(row.time)) {
      errors.push({ row: rowNumber, message: 'Date or time is not valid.' });
      continue;
    }

    let when: Date;
    try {
      when = scheduledInstant(row.date, row.time, row.timezone || 'UTC');
    } catch (error) {
      errors.push({ row: rowNumber, message: errorMessage(error) });
      continue;
    }
    if (when.getTime() <= Date.now()) {
      errors.push({ row: rowNumber, message: 'That time has already passed.' });
      continue;
    }

    let contentId: string | null = null;
    let publicationId: string | null = null;
    try {
      const content = await contentService.createContentItem(userId, tenant, {
        title: text.slice(0, 30) || 'Scheduled post',
        contentType: 'post',
        labels: [],
        tags: [],
        notes: null,
        metadata: { text },
      });
      contentId = content._id.toString();
      const publication = await publicationService.createPublication(userId, tenant, contentId, {
        socialProviderAccountId: row.accountId,
        targetType: 'post',
        content: { text, hashtags: [], linkUrl: null },
        mediaAssetIds: [],
        thread: [],
        providerOptions: {},
        publicationMetadata: {},
      });
      publicationId = publication._id.toString();
      if (publication.status === 'invalid') {
        throw new BadRequestError('This caption cannot be scheduled for that account.');
      }
      await publicationSchedulerService.schedulePublication(userId, tenant, publicationId, {
        scheduledAt: when,
        timezone: row.timezone || 'UTC',
      });
      scheduled += 1;
    } catch (error) {
      let alreadyScheduled = false;
      if (publicationId) {
        const current = await PublicationModel.findById(publicationId);
        alreadyScheduled = current?.status === 'scheduled';
        if (!alreadyScheduled) {
          await PublicationModel.updateOne({ _id: publicationId }, { $set: { deletedAt: new Date() } });
        }
      }
      if (contentId && !alreadyScheduled) {
        await ContentItemModel.updateOne({ _id: contentId }, { $set: { deletedAt: new Date() } });
      }
      if (alreadyScheduled) scheduled += 1;
      else errors.push({ row: rowNumber, message: errorMessage(error) });
    }
  }

  return { scheduled, errors };
}
