import {
  formatCompactDate,
  pad2,
  type CalendarEventDetails,
  type LocalDateTimeParts,
} from './calendar-helpers';
import { slugifyText } from './slug-utils';

function formatCompactUtcDateTime(date: Date): string {
  return (
    `${date.getUTCFullYear()}${pad2(date.getUTCMonth() + 1)}${pad2(date.getUTCDate())}` +
    `T${pad2(date.getUTCHours())}${pad2(date.getUTCMinutes())}${pad2(date.getUTCSeconds())}Z`
  );
}

function getTimeZoneOffsetMs(utcTimestamp: number, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(utcTimestamp));

  const values: Record<string, number> = {};
  for (const part of parts) {
    if (part.type !== 'literal') values[part.type] = Number(part.value);
  }

  const hour = values.hour === 24 ? 0 : values.hour;
  const zonedAsUtc = Date.UTC(
    values.year,
    values.month - 1,
    values.day,
    hour,
    values.minute,
    values.second
  );
  return zonedAsUtc - utcTimestamp;
}

export function zonedLocalToUtc(
  local: LocalDateTimeParts,
  timeZone: string
): Date {
  const utcGuess = Date.UTC(
    local.year,
    local.month - 1,
    local.day,
    local.hour,
    local.minute,
    0
  );
  try {
    const offset1 = getTimeZoneOffsetMs(utcGuess, timeZone);
    const candidate = utcGuess - offset1;
    const offset2 = getTimeZoneOffsetMs(candidate, timeZone);
    return new Date(offset2 !== offset1 ? utcGuess - offset2 : candidate);
  } catch {
    return new Date(utcGuess);
  }
}

export function escapeIcsText(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/\r\n|\r|\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

export function foldIcsLine(line: string): string {
  const encoder = new TextEncoder();
  if (encoder.encode(line).length <= 75) return line;

  const lines: string[] = [];
  let current = '';
  let currentBytes = 0;

  for (const ch of line) {
    const chBytes = encoder.encode(ch).length;
    if (currentBytes + chBytes > 75 && current.length > 0) {
      lines.push(current);
      current = ` ${ch}`;
      currentBytes = 1 + chBytes;
    } else {
      current += ch;
      currentBytes += chBytes;
    }
  }
  if (current) lines.push(current);
  return lines.join('\r\n');
}

export function buildIcsContent(
  details: CalendarEventDetails,
  now: Date = new Date()
): string {
  const rawLines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Someplace Social//Events//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${details.uid}`,
    `DTSTAMP:${formatCompactUtcDateTime(now)}`,
  ];

  if (details.isAllDay) {
    rawLines.push(`DTSTART;VALUE=DATE:${formatCompactDate(details.startLocal)}`);
    rawLines.push(`DTEND;VALUE=DATE:${formatCompactDate(details.endLocal)}`);
  } else {
    const startUtc = zonedLocalToUtc(details.startLocal, details.timeZone);
    const endUtc = zonedLocalToUtc(details.endLocal, details.timeZone);
    rawLines.push(`DTSTART:${formatCompactUtcDateTime(startUtc)}`);
    rawLines.push(`DTEND:${formatCompactUtcDateTime(endUtc)}`);
  }

  rawLines.push(`SUMMARY:${escapeIcsText(details.title)}`);
  if (details.location) rawLines.push(`LOCATION:${escapeIcsText(details.location)}`);
  if (details.description) {
    rawLines.push(`DESCRIPTION:${escapeIcsText(details.description)}`);
  }
  rawLines.push(`URL:${details.url}`);
  rawLines.push('STATUS:CONFIRMED');
  rawLines.push('END:VEVENT');
  rawLines.push('END:VCALENDAR');

  return `${rawLines.map(foldIcsLine).join('\r\n')}\r\n`;
}

export function getIcsFilename(details: CalendarEventDetails): string {
  const base = slugifyText(details.title) || 'event';
  const datePart = `${details.startLocal.year}-${pad2(
    details.startLocal.month
  )}-${pad2(details.startLocal.day)}`;
  return `${base}-${datePart}.ics`;
}

export function downloadIcsFile(filename: string, content: string): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' });
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => {
    URL.revokeObjectURL(objectUrl);
  }, 10_000);
}