import type { Event } from '../lib/google-sheets';

const MONTH_NAME_MAP: Record<string, number> = {
  jan: 1,
  january: 1,
  feb: 2,
  february: 2,
  mar: 3,
  march: 3,
  apr: 4,
  april: 4,
  may: 5,
  jun: 6,
  june: 6,
  jul: 7,
  july: 7,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  dec: 12,
  december: 12,
};

function buildValidUtcNoonDate(
  year: number,
  month: number,
  day: number
): Date | null {
  if (year < 2020 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }
  const date = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
  if (
    Number.isNaN(date.getTime()) ||
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return date;
}

export function parseLastUpdatedDate(value?: string | null): Date | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;

  const gvizMatch = trimmed.match(/^Date\((\d{4}),\s*(\d{1,2}),\s*(\d{1,2})\)$/);
  if (gvizMatch) {
    return buildValidUtcNoonDate(
      Number(gvizMatch[1]),
      Number(gvizMatch[2]) + 1,
      Number(gvizMatch[3])
    );
  }

  const isoMatch = trimmed.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:$|T|\s)/);
  if (isoMatch) {
    return buildValidUtcNoonDate(
      Number(isoMatch[1]),
      Number(isoMatch[2]),
      Number(isoMatch[3])
    );
  }

  const slashMatch = trimmed.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (slashMatch) {
    return buildValidUtcNoonDate(
      Number(slashMatch[3]),
      Number(slashMatch[1]),
      Number(slashMatch[2])
    );
  }

  const monthFirstMatch = trimmed.match(/^([A-Za-z]+)\.?\s+(\d{1,2}),?\s+(\d{4})$/);
  if (monthFirstMatch) {
    const month = MONTH_NAME_MAP[monthFirstMatch[1].toLowerCase()];
    if (month) {
      return buildValidUtcNoonDate(
        Number(monthFirstMatch[3]),
        month,
        Number(monthFirstMatch[2])
      );
    }
  }

  const dayFirstMatch = trimmed.match(/^(\d{1,2})\s+([A-Za-z]+)\.?,?\s+(\d{4})$/);
  if (dayFirstMatch) {
    const month = MONTH_NAME_MAP[dayFirstMatch[2].toLowerCase()];
    if (month) {
      return buildValidUtcNoonDate(
        Number(dayFirstMatch[3]),
        month,
        Number(dayFirstMatch[1])
      );
    }
  }

  if (/\b20\d{2}\b/.test(trimmed)) {
    const timestamp = Date.parse(trimmed);
    if (!Number.isNaN(timestamp)) {
      const parsed = new Date(timestamp);
      return buildValidUtcNoonDate(
        parsed.getFullYear(),
        parsed.getMonth() + 1,
        parsed.getDate()
      );
    }
  }

  return null;
}

export function getLastUpdatedFromEvents(
  events: Pick<Event, 'lastVerified'>[],
  lang: 'en' | 'es' = 'en'
): string | null {
  let newestDate: Date | null = null;
  for (const ev of events) {
    const parsed = parseLastUpdatedDate(ev.lastVerified);
    if (!parsed) continue;
    if (!newestDate || parsed.getTime() > newestDate.getTime()) {
      newestDate = parsed;
    }
  }
  if (!newestDate) return null;
  return newestDate.toLocaleDateString(lang === 'es' ? 'es' : 'en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function formatIsoDateAttribute(value?: string | null): string | null {
  const date = parseLastUpdatedDate(value);
  return date ? date.toISOString().slice(0, 10) : null;
}