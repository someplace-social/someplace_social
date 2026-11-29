import { type CityConfig, getCityTimeZone } from '../lib/cities';
import type { Event } from '../lib/google-sheets';
import { getEventDisplayDetails, getNextEventOccurrence } from './event-helpers';
import { normalizeContactText, parseContactWithLinks } from './linkify';
import { getEventAbsoluteUrl, slugifyText } from './slug-utils';
import { formatTimeRange, parseHour } from './time-utils';
import { ensureExternalUrl } from './url-utils';

export type LocalDateTimeParts = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
};

export type CalendarEventDetails = {
  title: string;
  location: string;
  description: string;
  url: string;
  uid: string;
  timeZone: string;
  isAllDay: boolean;
  startLocal: LocalDateTimeParts;
  endLocal: LocalDateTimeParts;
  copySummary: string;
};

type CalendarCityInput = Pick<
  CityConfig,
  'slug' | 'name' | 'heroLocation' | 'timeZone'
>;

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function normalizeForMatch(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function addCalendarDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

function dateToParts(date: Date, hour: number, minute: number): LocalDateTimeParts {
  return {
    year: date.getFullYear(),
    month: date.getMonth() + 1,
    day: date.getDate(),
    hour,
    minute,
  };
}

export function formatCompactDate(parts: LocalDateTimeParts): string {
  return `${parts.year}${pad2(parts.month)}${pad2(parts.day)}`;
}

function formatCompactLocalDateTime(parts: LocalDateTimeParts): string {
  return `${formatCompactDate(parts)}T${pad2(parts.hour)}${pad2(parts.minute)}00`;
}

function buildCalendarLocation(event: Event, city: CalendarCityInput): string {
  const { displayVenue, showDistinctAddress } = getEventDisplayDetails(
    event,
    city.name
  );
  const parts: string[] = [];
  if (displayVenue) parts.push(displayVenue);
  if (showDistinctAddress) {
    parts.push(event.location.trim());
  } else if (!displayVenue && event.area.trim()) {
    parts.push(event.area.trim());
  }
  if (parts.length === 0) return '';

  const combined = normalizeForMatch(parts.join(', '));
  if (!combined.includes(normalizeForMatch(city.name))) {
    parts.push(city.heroLocation || city.name);
  }
  return parts.join(', ');
}

function buildCalendarDescription(
  event: Event,
  city: CalendarCityInput,
  canonicalUrl: string
): string {
  const {
    organizerName,
    showOrganizer,
    recurrenceText,
    preRegistrationText,
    registrationUrl,
  } = getEventDisplayDetails(event, city.name);

  const aboutText = (event.about || event.notes || '').trim();
  const detailLines: string[] = [];

  if (event.price?.trim()) detailLines.push(`Price: ${event.price.trim()}`);
  if (event.age?.trim()) detailLines.push(`Age: ${event.age.trim()}`);

  if (preRegistrationText && registrationUrl) {
    detailLines.push(
      preRegistrationText.toLowerCase() === 'registration'
        ? `RSVP: ${registrationUrl}`
        : `RSVP: ${preRegistrationText} (${registrationUrl})`
    );
  } else if (registrationUrl) {
    detailLines.push(`RSVP: ${registrationUrl}`);
  } else if (preRegistrationText) {
    detailLines.push(`RSVP: ${preRegistrationText}`);
  }

  if (recurrenceText) detailLines.push(`Schedule: ${recurrenceText}`);
  if (showOrganizer) detailLines.push(`Hosted by: ${organizerName}`);

  const rawContact = normalizeContactText(event.contact);
  if (rawContact) {
    const formattedContact = parseContactWithLinks(rawContact)
      .map((seg) =>
        seg.type === 'link' && /^https?:\/\//i.test(seg.href) ? seg.href : seg.text
      )
      .join('');
    detailLines.push(`Contact: ${formattedContact || rawContact}`);
  }

  const mapUrl = event.map?.trim() ? ensureExternalUrl(event.map.trim()) : '';
  if (mapUrl) detailLines.push(`Map: ${mapUrl}`);

  detailLines.push(`Event info: ${canonicalUrl}`);
  return [aboutText, detailLines.join('\n')].filter(Boolean).join('\n\n');
}

export function resolveCalendarOccurrence(
  event: Event,
  city: CalendarCityInput,
  selectedDate?: Date | null
): CalendarEventDetails | null {
  const timeZone = getCityTimeZone(city as CityConfig);
  const occurrenceDate =
    selectedDate ?? getNextEventOccurrence(event, timeZone, 90)?.date ?? null;
  if (!occurrenceDate) return null;

  const dayDate = new Date(
    occurrenceDate.getFullYear(),
    occurrenceDate.getMonth(),
    occurrenceDate.getDate()
  );

  const rawStart = (event.startTime || '').trim();
  const rawEnd = (event.endTime || '').trim();
  const hasStartTime = Boolean(rawStart && /\d/.test(rawStart));
  const hasEndTime = Boolean(rawEnd && /\d/.test(rawEnd));

  let isAllDay = false;
  let startLocal: LocalDateTimeParts;
  let endLocal: LocalDateTimeParts;
  let timeSummary = '';

  if (!hasStartTime) {
    isAllDay = true;
    startLocal = dateToParts(dayDate, 0, 0);
    endLocal = dateToParts(addCalendarDays(dayDate, 1), 0, 0);
  } else {
    const startTotalMins = Math.round(parseHour(rawStart) * 60);
    startLocal = dateToParts(
      dayDate,
      Math.floor(startTotalMins / 60) % 24,
      startTotalMins % 60
    );

    const rawEndMins = hasEndTime ? Math.round(parseHour(rawEnd) * 60) : null;
    if (rawEndMins !== null && rawEndMins !== startTotalMins) {
      const endDay = rawEndMins < startTotalMins ? addCalendarDays(dayDate, 1) : dayDate;
      endLocal = dateToParts(
        endDay,
        Math.floor(rawEndMins / 60) % 24,
        rawEndMins % 60
      );
    } else {
      const fallbackTotal = startTotalMins + 60;
      const wrapped = fallbackTotal % 1440;
      endLocal = dateToParts(
        addCalendarDays(dayDate, Math.floor(fallbackTotal / 1440)),
        Math.floor(wrapped / 60),
        wrapped % 60
      );
    }

    const { start, end } = formatTimeRange(rawStart, rawEnd);
    timeSummary = start && end ? `${start}–${end}` : start;
  }

  const title = event.title.trim();
  const { displayVenue } = getEventDisplayDetails(event, city.name);
  const venueName = displayVenue || event.area.trim();
  const formattedDay = dayDate.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
  const whenPart = [formattedDay, timeSummary].filter(Boolean).join(' ');
  const includeVenue =
    Boolean(venueName) &&
    !normalizeForMatch(title).includes(normalizeForMatch(venueName));
  const copySummary = `${whenPart}: ${includeVenue ? `${title} at ${venueName}` : title}`;

  const canonicalUrl = getEventAbsoluteUrl(city.slug, event);
  const uidBase = slugifyText(event.id || title) || 'event';

  return {
    title,
    location: buildCalendarLocation(event, city),
    description: buildCalendarDescription(event, city, canonicalUrl),
    url: canonicalUrl,
    uid: `${uidBase}-${formatCompactDate(startLocal)}@someplacesocial.org`,
    timeZone,
    isAllDay,
    startLocal,
    endLocal,
    copySummary,
  };
}

export function buildGoogleCalendarUrl(details: CalendarEventDetails): string {
  const params = new URLSearchParams();
  params.set('action', 'TEMPLATE');
  params.set('text', details.title);

  if (details.isAllDay) {
    params.set(
      'dates',
      `${formatCompactDate(details.startLocal)}/${formatCompactDate(details.endLocal)}`
    );
  } else {
    params.set(
      'dates',
      `${formatCompactLocalDateTime(details.startLocal)}/${formatCompactLocalDateTime(
        details.endLocal
      )}`
    );
    params.set('ctz', details.timeZone);
  }

  if (details.location) params.set('location', details.location);
  if (details.description) {
    const maxLen = 1500;
    const safeDesc =
      details.description.length > maxLen
        ? `${details.description.slice(0, maxLen - 1).trimEnd()}…`
        : details.description;
    params.set('details', safeDesc);
  }

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}