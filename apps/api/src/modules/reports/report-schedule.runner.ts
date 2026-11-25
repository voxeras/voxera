import { ReportModel } from '../../database/models/report.model';
import { ReportScheduleModel } from '../../database/models/report-schedule.model';
import { enqueueJob } from '../../common/services/job-queue';
import { QUEUE_NAMES } from '@voxera/constants';

function parseMinutes(time: string) {
  const match = /^(\d{1,2}):(\d{2})$/.exec(time || '');
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour > 23 || minute > 59) return null;
  return hour * 60 + minute;
}

function isScheduleDue(schedule: {
  frequency: string;
  time: string;
  dayOfWeek?: number | null;
  dayOfMonth?: number | null;
  lastRunAt?: Date | null;
}, now: Date) {
  const minutes = parseMinutes(schedule.time);
  if (minutes == null) return false;
  const slot = new Date(now);
  slot.setHours(Math.floor(minutes / 60), minutes % 60, 0, 0);
  if (now < slot) return false;

  if (schedule.frequency === 'daily') {
    return !schedule.lastRunAt || schedule.lastRunAt < slot;
  }
  if (schedule.frequency === 'weekly') {
    if (schedule.dayOfWeek != null && now.getDay() !== Number(schedule.dayOfWeek)) return false;
    const boundary = new Date(slot);
    if (schedule.dayOfWeek == null) boundary.setDate(boundary.getDate() - 6);
    return !schedule.lastRunAt || schedule.lastRunAt < boundary;
  }
  if (schedule.frequency === 'monthly') {
    if (schedule.dayOfMonth != null && now.getDate() !== Number(schedule.dayOfMonth)) return false;
    const boundary = new Date(slot);
    if (schedule.dayOfMonth == null) boundary.setDate(boundary.getDate() - 27);
    return !schedule.lastRunAt || schedule.lastRunAt < boundary;
  }
  return false;
}

export async function sendDueReportSchedules() {
  const now = new Date();
  const schedules = await ReportScheduleModel.find({ enabled: true, deletedAt: null });
  let sent = 0;
  for (const schedule of schedules) {
    if (!isScheduleDue(schedule, now)) continue;
    const report = await ReportModel.findOne({
      _id: schedule.reportId,
      organizationId: schedule.organizationId,
      deletedAt: null,
    });
    if (!report) continue;
    await enqueueJob(
      QUEUE_NAMES.REPORTS_DELIVERY,
      {
        organizationId: schedule.organizationId,
        workspaceId: schedule.workspaceId,
        reportId: report._id.toString(),
        scheduleId: schedule._id.toString(),
        recipients: schedule.recipients || [],
        format: schedule.format || 'json',
      },
      'generate-report'
    );
    schedule.lastRunAt = now;
    await schedule.save();
    sent += 1;
  }
  return { sent };
}
