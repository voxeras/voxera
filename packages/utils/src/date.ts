import { format, startOfDay as fnsStartOfDay, endOfDay as fnsEndOfDay } from 'date-fns';
import { toZonedTime, fromZonedTime, getTimezoneOffset as tzOffset } from 'date-fns-tz';

export function formatDate(date: Date | number | string, formatStr: string = 'PP'): string {
  return format(new Date(date), formatStr);
}

export function formatDateTime(date: Date | number | string, formatStr: string = 'PPpp'): string {
  return format(new Date(date), formatStr);
}

export function toUTC(date: Date, timeZone: string): Date {
  return fromZonedTime(date, timeZone);
}

export function fromUTC(date: Date, timeZone: string): Date {
  return toZonedTime(date, timeZone);
}

export function getTimezoneOffset(timeZone: string, date: Date = new Date()): number {
  return tzOffset(timeZone, date);
}

export function startOfDay(date: Date, timeZone: string): Date {
  const zonedDate = toZonedTime(date, timeZone);
  const start = fnsStartOfDay(zonedDate);
  return fromZonedTime(start, timeZone);
}

export function endOfDay(date: Date, timeZone: string): Date {
  const zonedDate = toZonedTime(date, timeZone);
  const end = fnsEndOfDay(zonedDate);
  return fromZonedTime(end, timeZone);
}
