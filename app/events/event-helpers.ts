import { Event } from '../lib/google-sheets';
import {
  CityConfig,
  SITE_URL,
  getCityCountryCode,
  getCityPriceConfig,
  getCityTimeZone,
} from '../lib/cities';
import {
  ensureExternalUrl,
  extractAnchorDate,
  formatRecurrenceText,
  formatTimeRange,
  isDateRecurringEvent,
  isEventActiveOnDate,
  matchesDay,
  parseEventPrice,
  parseHour,
} from './utils';

export type EventResolutionResult = {
  event: Event;
  canonicalSlug: string;
  isCanonical: boolean;
};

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
  preRegistrationText: string;
  registrationUrl: string;
  needsSignupIcon: boolean;
  mapsHref: string;
  moreDetailsUrl: string;
};

export type ProveItSource = {
  prefix: 'Listed at ' | 'Also, at ';
  url: string;
  href: string;
  notes: string;
};

export type DirectoryGroup = {
  key: string;
  label: string;
  events: Event[];
};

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

const DIRECTORY_WEEKDAYS = [
  { key: 'mon', label: 'Monday' },
  { key: 'tue', label: 'Tuesday' },
  { key: 'wed', label: 'Wednesday' },
  { key: 'thu', label: 'Thursday' },
  { key: 'fri', label: 'Friday' },
  { key: 'sat', label: 'Saturday' },
  { key: 'sun', label: 'Sunday' },
] as const;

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
  events: Pick<Event, 'lastVerified'>[]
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
  return newestDate.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function formatIsoDateAttribute(value?: string | null): string | null {
  const date = parseLastUpdatedDate(value);
  if (!date) return null;
  return date.toISOString().slice(0, 10);
}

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
      if (hourDiff !== 0) return hourDiff;
      return a.title.localeCompare(b.title);
    });

  const groups: DirectoryGroup[] = [];
  if (dailyEvents.length > 0) {
    groups.push({
      key: 'daily',
      label: 'Daily',
      events: sortByTimeThenTitle(dailyEvents),
    });
  }

  for (const day of DIRECTORY_WEEKDAYS) {
    const bucket = weekdayBuckets.get(day.key)!;
    if (bucket.length > 0) {
      groups.push({
        key: day.key,
        label: day.label,
        events: sortByTimeThenTitle(bucket),
      });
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

function cleanOptionalField(raw?: string): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (!trimmed || trimmed.toLowerCase() === 'x') return '';
  return trimmed;
}

export function buildProveItSources(
  event: Pick<Event, 'url1' | 'url1Notes' | 'url2' | 'url2Notes'>
): ProveItSource[] {
  const url1 = cleanOptionalField(event.url1);
  const href1 = url1 ? ensureExternalUrl(url1) : '';
  const url1Notes = cleanOptionalField(event.url1Notes);

  const url2 = cleanOptionalField(event.url2);
  const href2 = url2 ? ensureExternalUrl(url2) : '';
  const url2Notes = cleanOptionalField(event.url2Notes);

  const sources: ProveItSource[] = [];
  if (url1 && href1) {
    sources.push({
      prefix: 'Listed at ',
      url: url1,
      href: href1,
      notes: url1Notes,
    });
  }
  if (url2 && href2) {
    sources.push({
      prefix: sources.length === 0 ? 'Listed at ' : 'Also, at ',
      url: url2,
      href: href2,
      notes: url2Notes,
    });
  }
  return sources;
}

export function getEventDisplayDetails(
  event: Event,
  cityName: string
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
    organizerName && event.organizerUrl
      ? ensureExternalUrl(event.organizerUrl)
      : '';
  const showOrganizer = Boolean(
    organizerName &&
      organizerName.toLowerCase() !== displayVenue.toLowerCase()
  );
  const recurrenceText = formatRecurrenceText(
    event.frequency,
    event.frequencyNotes
  );
  const rawPreReg = (event.preRegistration || '').trim();
  const registrationUrl = event.registrationUrl
    ? ensureExternalUrl(event.registrationUrl)
    : '';
  const preRegistrationText = rawPreReg || (registrationUrl ? 'Registration' : '');
  const regLower = preRegistrationText.toLowerCase();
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
  const moreDetailsUrl = cleanOptionalField(event.url1)
    ? ensureExternalUrl(event.url1)
    : '';
  return {
    displayVenue,
    venueUrl,
    showDistinctAddress,
    organizerName,
    organizerUrl,
    showOrganizer,
    recurrenceText,
    preRegistrationText,
    registrationUrl,
    needsSignupIcon,
    mapsHref,
    moreDetailsUrl,
  };
}

export function slugifyText(text: string): string {
  if (!text) return '';
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/['’‘`]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function normalizeEventId(id?: string): string {
  if (!id) return '';
  return id
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase();
}

export function getEventSlug(event: Pick<Event, 'id' | 'title'>): string {
  const titleSlug = slugifyText(event.title);
  const idPart = normalizeEventId(event.id);
  if (idPart && titleSlug) {
    return `${titleSlug}-${idPart}`;
  }
  if (idPart) {
    return `event-${idPart}`;
  }
  return titleSlug || 'event';
}

export function getEventPath(citySlug: string, event: Pick<Event, 'id' | 'title'>): string {
  return `/${citySlug}/events/${getEventSlug(event)}`;
}

export function getEventAbsoluteUrl(
  citySlug: string,
  event: Pick<Event, 'id' | 'title'>
): string {
  return `${SITE_URL}${getEventPath(citySlug, event)}`;
}

export function resolveEventBySlug(
  events: Event[],
  rawSlug: string
): EventResolutionResult | null {
  if (!rawSlug || events.length === 0) return null;
  let decoded = rawSlug;
  try {
    decoded = decodeURIComponent(rawSlug);
  } catch {
  }
  const normalizedSlug = decoded.trim().toLowerCase().replace(/^\/+|\/+$/g, '');
  if (!normalizedSlug) return null;
  for (const ev of events) {
    const canonicalSlug = getEventSlug(ev);
    if (canonicalSlug === normalizedSlug) {
      return { event: ev, canonicalSlug, isCanonical: true };
    }
  }
  for (const ev of events) {
    const normId = normalizeEventId(ev.id);
    if (!normId) continue;
    if (normId === normalizedSlug) {
      const canonicalSlug = getEventSlug(ev);
      return { event: ev, canonicalSlug, isCanonical: false };
    }
  }
  const lastDashIdx = normalizedSlug.lastIndexOf('-');
  if (lastDashIdx !== -1 && lastDashIdx < normalizedSlug.length - 1) {
    const trailingId = normalizedSlug.slice(lastDashIdx + 1);
    const exactTrailingMatch = events.find(
      (ev) => normalizeEventId(ev.id) === trailingId
    );
    if (exactTrailingMatch) {
      const canonicalSlug = getEventSlug(exactTrailingMatch);
      return {
        event: exactTrailingMatch,
        canonicalSlug,
        isCanonical: canonicalSlug === normalizedSlug,
      };
    }
  }
  let bestHyphenatedMatch: Event | null = null;
  let bestIdLen = 0;
  for (const ev of events) {
    const normId = normalizeEventId(ev.id);
    if (!normId || !normId.includes('-')) continue;
    if (normalizedSlug.endsWith(`-${normId}`) && normId.length > bestIdLen) {
      bestHyphenatedMatch = ev;
      bestIdLen = normId.length;
    }
  }
  if (bestHyphenatedMatch) {
    const canonicalSlug = getEventSlug(bestHyphenatedMatch);
    return {
      event: bestHyphenatedMatch,
      canonicalSlug,
      isCanonical: canonicalSlug === normalizedSlug,
    };
  }
  const barePrefixMatch = events.find((ev) => {
    const normId = normalizeEventId(ev.id);
    return Boolean(normId) && normId.startsWith(`${normalizedSlug}-`);
  });
  if (barePrefixMatch) {
    const canonicalSlug = getEventSlug(barePrefixMatch);
    return {
      event: barePrefixMatch,
      canonicalSlug,
      isCanonical: false,
    };
  }
  if (lastDashIdx !== -1 && lastDashIdx < normalizedSlug.length - 1) {
    const trailingId = normalizedSlug.slice(lastDashIdx + 1);
    const trailingPrefixMatch = events.find((ev) => {
      const normId = normalizeEventId(ev.id);
      return Boolean(normId) && normId.startsWith(`${trailingId}-`);
    });
    if (trailingPrefixMatch) {
      const canonicalSlug = getEventSlug(trailingPrefixMatch);
      return {
        event: trailingPrefixMatch,
        canonicalSlug,
        isCanonical: false,
      };
    }
  }
  const idLessEvents = events.filter((ev) => !normalizeEventId(ev.id));
  const idLessTitleMatch = idLessEvents.find(
    (ev) => slugifyText(ev.title) === normalizedSlug
  );
  if (idLessTitleMatch) {
    const canonicalSlug = getEventSlug(idLessTitleMatch);
    return {
      event: idLessTitleMatch,
      canonicalSlug,
      isCanonical: canonicalSlug === normalizedSlug,
    };
  }
  const hasTrailingNumericId = /-\d+$/.test(normalizedSlug);
  if (!hasTrailingNumericId) {
    const titleMatch = events.find((ev) => slugifyText(ev.title) === normalizedSlug);
    if (titleMatch) {
      const canonicalSlug = getEventSlug(titleMatch);
      return {
        event: titleMatch,
        canonicalSlug,
        isCanonical: canonicalSlug === normalizedSlug,
      };
    }
  }
  return null;
}

export function getCityToday(timeZone: string, now: Date = new Date()): Date {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
    }).formatToParts(now);
    const year = Number(parts.find((p) => p.type === 'year')?.value);
    const month = Number(parts.find((p) => p.type === 'month')?.value);
    const day = Number(parts.find((p) => p.type === 'day')?.value);
    if (year && month && day) {
      return new Date(year, month - 1, day);
    }
  } catch {
  }
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

export function formatOccurrenceLabel(date: Date, offsetDays: number): string {
  if (offsetDays === 0) return 'Today';
  if (offsetDays === 1) return 'Tomorrow';
  const formatted = date.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
  return `Next: ${formatted}`;
}

export function getNextEventOccurrence(
  event: Event,
  timeZone: string,
  maxDays: number = 90,
  now: Date = new Date()
): NextOccurrenceResult | null {
  const startDay = getCityToday(timeZone, now);
  for (let offset = 0; offset <= maxDays; offset++) {
    const candidate = new Date(startDay);
    candidate.setDate(startDay.getDate() + offset);
    if (isEventActiveOnDate(event, candidate)) {
      return {
        date: candidate,
        offsetDays: offset,
        label: formatOccurrenceLabel(candidate, offset),
        isToday: offset === 0,
        isTomorrow: offset === 1,
      };
    }
  }
  return null;
}

export function buildScheduleLine(event: Event): string {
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
    if (recurrencePart.toLowerCase().includes(dayRaw.toLowerCase())) {
      whenPart = recurrencePart;
    } else {
      whenPart = `${dayRaw} (${recurrencePart})`;
    }
  } else {
    whenPart = dayRaw || recurrencePart;
  }
  return [whenPart, timePart].filter(Boolean).join(' · ');
}

export function buildEventInviteText(event: Event, citySlug: string): string {
  const url = getEventAbsoluteUrl(citySlug, event);
  const title = event.title.trim();
  const scheduleLine = buildScheduleLine(event);
  const venue = (event.venue || event.location || '').trim();
  const area = (event.area || '').trim();
  let placePart = '';
  if (venue && area && venue.toLowerCase() !== area.toLowerCase()) {
    placePart = `${venue} (${area})`;
  } else {
    placePart = venue || area;
  }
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

export function buildEventMetaDescription(event: Event, city: CityConfig): string {
  const schedule = buildScheduleLine(event);
  const venue = (event.venue || event.location || '').trim();
  const area = (event.area || '').trim();
  const price = (event.price || '').trim();
  const about = (event.about || event.notes || '').replace(/\s+/g, ' ').trim();
  let locationPhrase = '';
  if (venue && area && venue.toLowerCase() !== area.toLowerCase()) {
    locationPhrase = `${venue} (${area})`;
  } else {
    locationPhrase = venue || area || city.heroLocation;
  }
  const headParts: string[] = [];
  if (schedule && locationPhrase) {
    headParts.push(`${schedule} at ${locationPhrase}`);
  } else if (schedule) {
    headParts.push(schedule);
  } else if (locationPhrase) {
    headParts.push(`${locationPhrase}, ${city.name}`);
  }
  if (price) {
    headParts.push(price);
  }
  const headerSummary = headParts.join(' · ');
  const full = [headerSummary ? `${headerSummary}.` : '', about]
    .filter(Boolean)
    .join(' ');
  if (full.length <= 160) return full;
  const sliced = full.slice(0, 157);
  const lastSpace = sliced.lastIndexOf(' ');
  const trimmed = lastSpace > 90 ? sliced.slice(0, lastSpace) : sliced;
  return `${trimmed.replace(/[.,;:\s]+$/, '')}…`;
}

function getTimeZoneOffsetString(date: Date, timeZone: string): string {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      timeZoneName: 'longOffset',
    }).formatToParts(date);
    const tzName = parts.find((p) => p.type === 'timeZoneName')?.value || '';
    const match = tzName.match(/GMT([+-]\d{2}):?(\d{2})/);
    if (match) {
      return `${match[1]}:${match[2]}`;
    }
    if (tzName === 'GMT') return 'Z';
  } catch {
  }
  return timeZone === 'America/Bogota' ? '-05:00' : '-07:00';
}

function formatLocalIsoDateTime(
  date: Date,
  decimalHour: number,
  timeZone: string
): string {
  const totalMinutes = Math.round(decimalHour * 60);
  const hours = Math.floor(totalMinutes / 60) % 24;
  const minutes = totalMinutes % 60;
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  const hh = String(hours).padStart(2, '0');
  const min = String(minutes).padStart(2, '0');
  const offset = getTimeZoneOffsetString(
    new Date(Date.UTC(yyyy, date.getMonth(), date.getDate(), 12, 0, 0)),
    timeZone
  );
  return `${yyyy}-${mm}-${dd}T${hh}:${min}:00${offset}`;
}

function formatLocalIsoDate(date: Date): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function buildEventJsonLd(
  event: Event,
  city: CityConfig,
  canonicalUrl: string,
  occurrence: NextOccurrenceResult | null
): Record<string, unknown> | null {
  const {
    displayVenue,
    venueUrl,
    organizerName,
    organizerUrl,
    registrationUrl,
  } = getEventDisplayDetails(event, city.name);
  if (!occurrence || (!displayVenue && !city.name)) {
    return null;
  }
  const timeZone = getCityTimeZone(city);
  const hasStartTime = Boolean((event.startTime || '').trim());
  const startHour = parseHour(event.startTime);
  const startDate = hasStartTime
    ? formatLocalIsoDateTime(occurrence.date, startHour, timeZone)
    : formatLocalIsoDate(occurrence.date);
  let endDate: string | undefined;
  if (hasStartTime && (event.endTime || '').trim()) {
    const endHour = parseHour(event.endTime);
    const endDay = new Date(occurrence.date);
    if (endHour < startHour) {
      endDay.setDate(endDay.getDate() + 1);
    }
    endDate = formatLocalIsoDateTime(endDay, endHour, timeZone);
  }
  const priceConfig = getCityPriceConfig(city);
  const hasExplicitUsd = /\busd\b/i.test(event.price || '');
  const offerCurrencyCode = hasExplicitUsd ? 'USD' : priceConfig.currencyCode;
  const numericPrice = parseEventPrice(event.price, offerCurrencyCode);
  const resolvedOfferPrice =
    numericPrice !== null
      ? offerCurrencyCode === 'COP'
        ? Math.round(numericPrice * 1000)
        : numericPrice
      : null;
  const description = (event.about || event.notes || '').trim();
  const streetAddress = (event.location || '').trim();
  const countryCode = getCityCountryCode(city);
  const imageUrl = `${canonicalUrl}/opengraph-image`;
  const jsonLd: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Event',
    name: event.title.trim(),
    startDate,
    ...(endDate ? { endDate } : {}),
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    eventStatus: 'https://schema.org/EventScheduled',
    url: canonicalUrl,
    image: imageUrl,
    location: {
      '@type': 'Place',
      name: displayVenue || city.heroLocation,
      ...(venueUrl ? { url: venueUrl } : {}),
      address: {
        '@type': 'PostalAddress',
        ...(streetAddress ? { streetAddress } : {}),
        addressLocality: city.name,
        ...(city.region ? { addressRegion: city.region } : {}),
        ...(countryCode ? { addressCountry: countryCode } : {}),
      },
    },
    ...(description ? { description } : {}),
    ...(organizerName
      ? {
          organizer: {
            '@type': 'Organization',
            name: organizerName,
            ...(organizerUrl ? { url: organizerUrl } : {}),
          },
        }
      : {}),
    ...(resolvedOfferPrice !== null
      ? {
          offers: {
            '@type': 'Offer',
            price: resolvedOfferPrice,
            priceCurrency: offerCurrencyCode,
            availability: 'https://schema.org/InStock',
            url: registrationUrl || canonicalUrl,
          },
        }
      : {}),
  };
  return jsonLd;
}