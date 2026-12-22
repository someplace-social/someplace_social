import type { Event } from '../lib/google-sheets';
import {
  type Lang,
  translatePreRegistration,
  translateRecurrenceText,
} from '../lib/i18n';
import { getCityToday, matchesDay } from './day-utils';
import {
  extractAnchorDate,
  hasCertainOccurrenceSchedule,
  isDateRecurringEvent,
  isEventActiveOnDate,
  parseOneTimeDate,
} from './recurrence-utils';
import { getEventAbsoluteUrl } from './slug-utils';
import { formatRecurrenceText, formatTimeRange, parseHour } from './time-utils';
import { cleanOptionalField, ensureExternalUrl } from './url-utils';

export type NextOccurrenceResult = {
  date: Date;
  offsetDays: number;
  label: string;
  isToday: boolean;
  isTomorrow: boolean;
};

export type EventDisplayDetails = {
  displayVenue: string;
  venueUrl: string;
  showDistinctAddress: boolean;
  organizerName: string;
  organizerUrl: string;
  showOrganizer: boolean;
  recurrenceText: string;
  // One-time events only: e.g. "Fri, Dec 26, 2026". Empty otherwise.
  oneTimeDateLabel: string;
  preRegistrationText: string;
  registrationUrl: string;
  needsSignupIcon: boolean;
  mapsHref: string;
  moreDetailsUrl: string;
};

export type ProveItSource = {
  prefix: string;
  url: string;
  href: string;
  notes: string;
};

export type DirectoryGroup = {
  key: string;
  label: string;
  events: Event[];
};

const DIRECTORY_WEEKDAYS = [
  { key: 'mon', label: 'Monday' },
  { key: 'tue', label: 'Tuesday' },
  { key: 'wed', label: 'Wednesday' },
  { key: 'thu', label: 'Thursday' },
  { key: 'fri', label: 'Friday' },
  { key: 'sat', label: 'Saturday' },
  { key: 'sun', label: 'Sunday' },
] as const;

export function groupEventsForDirectory(events: Event[]): DirectoryGroup[] {
  if (events.length === 0) return [];

  const dailyEvents: Event[] = [];
  const weekdayBuckets = new Map<string, Event[]>(
    DIRECTORY_WEEKDAYS.map((d) => [d.key, []])
  );
  const otherEvents: Event[] = [];

  for (const ev of events) {
    if (isDateRecurringEvent(ev)) {
      otherEvents.push(ev);
      continue;
    }

    const daySpec =
      (ev.dayOfWeek || '').trim() ||
      [ev.frequency, extractAnchorDate(ev.frequencyNotes).cleanedNotes]
        .filter(Boolean)
        .join(' ')
        .trim();

    if (/\b(?:daily|everyday|every day)\b/i.test(daySpec)) {
      dailyEvents.push(ev);
      continue;
    }

    let matchedAny = false;
    for (const day of DIRECTORY_WEEKDAYS) {
      if (matchesDay(daySpec, day.label)) {
        weekdayBuckets.get(day.key)!.push(ev);
        matchedAny = true;
      }
    }

    if (!matchedAny) {
      otherEvents.push(ev);
    }
  }

  const sortByTimeThenTitle = (list: Event[]) =>
    list.sort((a, b) => {
      const hourDiff = parseHour(a.startTime) - parseHour(b.startTime);
      return hourDiff !== 0 ? hourDiff : a.title.localeCompare(b.title);
    });

  const groups: DirectoryGroup[] = [];
  if (dailyEvents.length > 0) {
    groups.push({ key: 'daily', label: 'Daily', events: sortByTimeThenTitle(dailyEvents) });
  }
  for (const day of DIRECTORY_WEEKDAYS) {
    const bucket = weekdayBuckets.get(day.key)!;
    if (bucket.length > 0) {
      groups.push({ key: day.key, label: day.label, events: sortByTimeThenTitle(bucket) });
    }
  }
  if (otherEvents.length > 0) {
    groups.push({
      key: 'other',
      label: 'Other Schedules',
      events: sortByTimeThenTitle(otherEvents),
    });
  }
  return groups;
}

export function buildProveItSources(
  event: Pick<Event, 'url1' | 'url1Notes' | 'url2' | 'url2Notes'>,
  lang: Lang = 'en'
): ProveItSource[] {
  const entries = [
    { url: cleanOptionalField(event.url1), notes: cleanOptionalField(event.url1Notes) },
    { url: cleanOptionalField(event.url2), notes: cleanOptionalField(event.url2Notes) },
  ];
  const sources: ProveItSource[] = [];
  for (const entry of entries) {
    const href = entry.url ? ensureExternalUrl(entry.url) : '';
    if (entry.url && href) {
      sources.push({
        prefix:
          sources.length === 0
            ? lang === 'es'
              ? 'Publicado en '
              : 'Listed at '
            : lang === 'es'
            ? 'También en '
            : 'Also, at ',
        url: entry.url,
        href,
        notes: entry.notes,
      });
    }
  }
  return sources;
}

export function getEventDisplayDetails(
  event: Event,
  cityName: string,
  lang: Lang = 'en'
): EventDisplayDetails {
  const displayVenue = (event.venue || event.location || '').trim();
  const venueUrl =
    displayVenue && event.venueUrl ? ensureExternalUrl(event.venueUrl) : '';
  const showDistinctAddress = Boolean(
    event.venue.trim() &&
      event.location.trim() &&
      event.venue.trim().toLowerCase() !== event.location.trim().toLowerCase()
  );
  const organizerName = (event.organization || '')
    .trim()
    .replace(/^hosted\s+by\s+/i, '')
    .trim();
  const organizerUrl =
    organizerName && event.organizerUrl ? ensureExternalUrl(event.organizerUrl) : '';
  const showOrganizer = Boolean(
    organizerName && organizerName.toLowerCase() !== displayVenue.toLowerCase()
  );
  const oneTime = parseOneTimeDate(event.date);
  const oneTimeDateLabel = oneTime
    ? new Date(oneTime.year, oneTime.month - 1, oneTime.day).toLocaleDateString(
        lang === 'es' ? 'es-CO' : 'en-US',
        { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }
      )
    : '';
  const recurrenceText = oneTime
    ? lang === 'es'
      ? `Una sola vez · ${oneTimeDateLabel}`
      : `One-time · ${oneTimeDateLabel}`
    : translateRecurrenceText(
        formatRecurrenceText(event.frequency, event.frequencyNotes),
        lang
      );
  const rawPreReg = (event.preRegistration || '').trim();
  const registrationUrl = event.registrationUrl
    ? ensureExternalUrl(event.registrationUrl)
    : '';
  const preRegistrationTextEn = rawPreReg || (registrationUrl ? 'Registration' : '');
  const preRegistrationText = translatePreRegistration(preRegistrationTextEn, lang);
  const regLower = preRegistrationTextEn.toLowerCase();
  const isDropInOrNoReg =
    regLower.startsWith('drop') ||
    regLower.startsWith('no ') ||
    regLower.includes('no rsvp') ||
    regLower.includes('no registration') ||
    regLower.includes('not required') ||
    regLower.includes('not needed');
  const needsSignupIcon =
    Boolean(registrationUrl) ||
    (!isDropInOrNoReg &&
      /\b(reg|register|registration|pre-?registration|rsvp|ticket|ticketed|pre-?pay|required|recommended|sign[\s-]?up)\b/i.test(
        regLower
      ));
  const mapsHref =
    (event.map ? ensureExternalUrl(event.map) : '') ||
    `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
      `${displayVenue || event.title}, ${cityName}`
    )}`;
  const rawUrl1 = cleanOptionalField(event.url1);
  const moreDetailsUrl = rawUrl1 ? ensureExternalUrl(rawUrl1) : '';
  return {
    displayVenue,
    venueUrl,
    showDistinctAddress,
    organizerName,
    organizerUrl,
    showOrganizer,
    recurrenceText,
    oneTimeDateLabel,
    preRegistrationText,
    registrationUrl,
    needsSignupIcon,
    mapsHref,
    moreDetailsUrl,
  };
}

export function formatOccurrenceLabel(
  date: Date,
  offsetDays: number,
  lang: Lang = 'en'
): string {
  if (offsetDays === 0) return lang === 'es' ? 'Hoy' : 'Today';
  if (offsetDays === 1) return lang === 'es' ? 'Mañana' : 'Tomorrow';
  const formatted = date.toLocaleDateString(lang === 'es' ? 'es' : 'en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
  return `${lang === 'es' ? 'Próximo' : 'Next'}: ${formatted}`;
}

export function getNextEventOccurrence(
  event: Event,
  timeZone: string,
  maxDays: number = 90,
  now: Date = new Date(),
  lang: Lang = 'en'
): NextOccurrenceResult | null {
  const startDay = getCityToday(timeZone, now);
  for (let offset = 0; offset <= maxDays; offset++) {
    const candidate = new Date(startDay);
    candidate.setDate(startDay.getDate() + offset);
    if (isEventActiveOnDate(event, candidate)) {
      return {
        date: candidate,
        offsetDays: offset,
        label: formatOccurrenceLabel(candidate, offset, lang),
        isToday: offset === 0,
        isTomorrow: offset === 1,
      };
    }
  }
  return null;
}

export function getCertainNextEventOccurrence(
  event: Event,
  timeZone: string,
  maxDays: number = 90,
  now: Date = new Date(),
  lang: Lang = 'en'
): NextOccurrenceResult | null {
  if (!hasCertainOccurrenceSchedule(event)) {
    return null;
  }
  return getNextEventOccurrence(event, timeZone, maxDays, now, lang);
}

export function buildScheduleLine(event: Event, lang: Lang = 'en'): string {
  const { start, end } = formatTimeRange(event.startTime, event.endTime);
  const timePart = start && end ? `${start} – ${end}` : start || '';
  const freqRaw = (event.frequency || '').trim();
  const notesClean = extractAnchorDate(event.frequencyNotes).cleanedNotes;
  const isPlainWeekly = /^weekly$/i.test(freqRaw) && !notesClean;
  const recurrencePart = formatRecurrenceText(freqRaw, notesClean);
  const dayRaw = (event.dayOfWeek || '').trim();
  let whenPart = '';
  if (/^varies$/i.test(dayRaw) || isDateRecurringEvent(event)) {
    whenPart = recurrencePart || freqRaw || 'Varies';
  } else if (dayRaw && recurrencePart && !isPlainWeekly) {
    whenPart = recurrencePart.toLowerCase().includes(dayRaw.toLowerCase())
      ? recurrencePart
      : `${dayRaw} (${recurrencePart})`;
  } else {
    whenPart = dayRaw || recurrencePart;
  }
  const line = [whenPart, timePart].filter(Boolean).join(' · ');
  return lang === 'es' ? translateRecurrenceText(line, lang) : line;
}

export function buildEventInviteText(
  event: Event,
  citySlug: string,
  lang: Lang = 'en'
): string {
  const url =
    lang === 'es'
      ? getEventAbsoluteUrl(citySlug, event).replace(
          `/${citySlug}/`,
          `/es/${citySlug}/`
        )
      : getEventAbsoluteUrl(citySlug, event);
  const title = event.title.trim();
  const scheduleLine = buildScheduleLine(event, lang);
  const venue = (event.venue || event.location || '').trim();
  const area = (event.area || '').trim();
  const placePart =
    venue && area && venue.toLowerCase() !== area.toLowerCase()
      ? `${venue} (${area})`
      : venue || area;
  const pricePart = (event.price || '').trim();
  const detailsLine = [placePart, pricePart].filter(Boolean).join(' · ');
  return [title, scheduleLine, detailsLine, url].filter(Boolean).join('\n');
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
    if (typeof document !== 'undefined') {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.focus();
      textarea.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(textarea);
      return ok;
    }
  } catch {
  }
  return false;
}