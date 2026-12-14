import {
  type CityConfig,
  getCityCountryCode,
  getCityPriceConfig,
  getCityTimeZone,
} from '../lib/cities';
import type { Event } from '../lib/google-sheets';
import { type Lang, translatePriceLabel } from '../lib/i18n';
import {
  buildScheduleLine,
  getEventDisplayDetails,
  type NextOccurrenceResult,
} from './event-helpers';
import { getCityToday } from './day-utils';
import {
  TIME_GROUPS,
  filterAndCountEvents,
  indexEvents,
} from './event-filter';
import type { EventFilterState } from './filter-url-utils';
import { getEffectivePriceConfig, parseEventPrice } from './price-utils';
import { getEventAbsoluteUrl } from './slug-utils';
import { hasCertainOccurrenceSchedule } from './recurrence-utils';
import { parseHour } from './time-utils';
import { ensureExternalUrl } from './url-utils';

export type ParsedMapAddress = {
  streetAddress: string;
  postalCode?: string;
};

function normalizeComparable(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function parseAddressFromMapUrl(
  rawMapUrl: string | undefined,
  venueName: string,
  city: Pick<CityConfig, 'name' | 'region' | 'sheetTab'>
): ParsedMapAddress | null {
  const safeUrl = rawMapUrl ? ensureExternalUrl(rawMapUrl) : '';
  if (!safeUrl) return null;

  let parsed: URL;
  try {
    parsed = new URL(safeUrl);
  } catch {
    return null;
  }

  let rawQuery =
    parsed.searchParams.get('query') ||
    parsed.searchParams.get('q') ||
    parsed.searchParams.get('destination') ||
    '';

  if (!rawQuery) {
    const placeMatch = parsed.pathname.match(/\/maps\/place\/([^/]+)/i);
    if (placeMatch && !placeMatch[1].startsWith('@')) {
      try {
        rawQuery = decodeURIComponent(placeMatch[1].replace(/\+/g, ' '));
      } catch {
        rawQuery = placeMatch[1].replace(/\+/g, ' ');
      }
    }
  }

  const trimmed = rawQuery.replace(/\s+/g, ' ').trim();
  if (!trimmed || /^-?\d+(?:\.\d+)?\s*,\s*-?\d+(?:\.\d+)?$/.test(trimmed)) {
    return null;
  }

  const parts = trimmed
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length === 0) return null;

  const normVenue = normalizeComparable(venueName);
  if (parts.length > 1 && normVenue) {
    const normFirst = normalizeComparable(parts[0]);
    if (
      normFirst === normVenue ||
      (normVenue.length >= 4 && normFirst.includes(normVenue))
    ) {
      parts.shift();
    }
  }

  let postalCode: string | undefined;

  if (parts.length > 1) {
    const lastNorm = normalizeComparable(parts[parts.length - 1]);
    if (
      lastNorm === 'colombia' ||
      lastNorm === 'usa' ||
      lastNorm === 'us' ||
      lastNorm === 'united states' ||
      lastNorm === 'united states of america'
    ) {
      parts.pop();
    }
  }

  if (parts.length > 1) {
    const lastPart = parts[parts.length - 1];
    const stateZipMatch = lastPart.match(
      /^([A-Za-z]{2}|Colorado|Antioquia)\s+(\d{5}(?:-\d{4})?)$/i
    );
    const bareZipMatch = lastPart.match(/^(\d{5}(?:-\d{4})?)$/);
    const regionNorm = normalizeComparable(city.region);
    const lastNorm = normalizeComparable(lastPart);

    if (stateZipMatch) {
      postalCode = stateZipMatch[2];
      parts.pop();
    } else if (bareZipMatch) {
      postalCode = bareZipMatch[1];
      parts.pop();
    } else if (
      lastNorm === 'co' ||
      lastNorm === 'antioquia' ||
      (regionNorm && lastNorm === regionNorm)
    ) {
      parts.pop();
    }
  }

  if (parts.length > 1) {
    const cityNames = new Set(
      [city.name, city.sheetTab].map(normalizeComparable).filter(Boolean)
    );
    if (cityNames.has(normalizeComparable(parts[parts.length - 1]))) {
      parts.pop();
    }
  }

  const streetAddress = parts.join(', ').trim();
  if (!streetAddress) return null;

  return {
    streetAddress,
    ...(postalCode ? { postalCode } : {}),
  };
}

export function buildEventMetaDescription(
  event: Event,
  city: CityConfig,
  lang: Lang = 'en'
): string {
  const schedule = buildScheduleLine(event, lang);
  const venue = (event.venue || event.location || '').trim();
  const area = (event.area || '').trim();
  const price = translatePriceLabel((event.price || '').trim(), lang);
  const about = (event.about || event.notes || '').replace(/\s+/g, ' ').trim();
  const locationPhrase =
    venue && area && venue.toLowerCase() !== area.toLowerCase()
      ? `${venue} (${area})`
      : venue || area || city.heroLocation;

  const headParts: string[] = [];
  if (schedule && locationPhrase) {
    headParts.push(`${schedule} ${lang === 'es' ? 'en' : 'at'} ${locationPhrase}`);
  } else if (schedule) {
    headParts.push(schedule);
  } else if (locationPhrase) {
    headParts.push(`${locationPhrase}, ${city.name}`);
  }
  if (price) headParts.push(price);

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
    if (match) return `${match[1]}:${match[2]}`;
    if (tzName === 'GMT') return 'Z';
  } catch {
  }
  return timeZone === 'America/Bogota' ? '-05:00' : '-07:00';
}

function formatLocalIsoDate(date: Date): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function formatLocalIsoDateTime(
  date: Date,
  decimalHour: number,
  timeZone: string
): string {
  const totalMinutes = Math.round(decimalHour * 60);
  const hours = Math.floor(totalMinutes / 60) % 24;
  const minutes = totalMinutes % 60;
  const hh = String(hours).padStart(2, '0');
  const min = String(minutes).padStart(2, '0');
  const offset = getTimeZoneOffsetString(
    new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), 12, 0, 0)),
    timeZone
  );
  return `${formatLocalIsoDate(date)}T${hh}:${min}:00${offset}`;
}

export function buildEventJsonLd(
  event: Event,
  city: CityConfig,
  canonicalUrl: string,
  occurrence: NextOccurrenceResult | null,
  lang: Lang = 'en'
): Record<string, unknown> | null {
  if (!hasCertainOccurrenceSchedule(event) || !occurrence) {
    return null;
  }

  const {
    displayVenue,
    venueUrl,
    organizerName,
    organizerUrl,
    registrationUrl,
  } = getEventDisplayDetails(event, city.name);
  if (!displayVenue && !city.name) {
    return null;
  }

  const timeZone = getCityTimeZone(city);
  const rawStart = (event.startTime || '').trim();
  const rawEnd = (event.endTime || '').trim();
  const hasStartTime = Boolean(rawStart && /\d/.test(rawStart));
  const startHour = parseHour(rawStart);
  const startDate = hasStartTime
    ? formatLocalIsoDateTime(occurrence.date, startHour, timeZone)
    : formatLocalIsoDate(occurrence.date);

  let endDate: string | undefined;
  if (hasStartTime && rawEnd && /\d/.test(rawEnd)) {
    const endHour = parseHour(rawEnd);
    const endDay = new Date(occurrence.date);
    if (endHour < startHour) endDay.setDate(endDay.getDate() + 1);
    endDate = formatLocalIsoDateTime(endDay, endHour, timeZone);
  }

  const priceConfig = getCityPriceConfig(city);
  const offerCurrencyCode = /\busd\b/i.test(event.price || '')
    ? 'USD'
    : priceConfig.currencyCode;
  const numericPrice = parseEventPrice(event.price, offerCurrencyCode);
  const resolvedOfferPrice =
    numericPrice !== null
      ? offerCurrencyCode === 'COP'
        ? Math.round(numericPrice * 1000)
        : numericPrice
      : null;
  const description = (event.about || event.notes || '').trim();
  const parsedMapAddress = parseAddressFromMapUrl(
    event.map,
    displayVenue,
    city
  );
  const streetAddress =
    parsedMapAddress?.streetAddress || (event.location || '').trim();
  const postalCode = parsedMapAddress?.postalCode;
  const countryCode = getCityCountryCode(city);

  return {
    '@context': 'https://schema.org',
    '@type': 'Event',
    name: event.title.trim(),
    ...(lang === 'es' ? { inLanguage: 'es' } : {}),
    startDate,
    ...(endDate ? { endDate } : {}),
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    eventStatus: 'https://schema.org/EventScheduled',
    url: canonicalUrl,
    image: `${canonicalUrl}/opengraph-image`,
    location: {
      '@type': 'Place',
      name: displayVenue || city.heroLocation,
      ...(venueUrl ? { url: venueUrl } : {}),
      address: {
        '@type': 'PostalAddress',
        ...(streetAddress ? { streetAddress } : {}),
        addressLocality: city.name,
        ...(city.region ? { addressRegion: city.region } : {}),
        ...(postalCode ? { postalCode } : {}),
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
}
export function getEventsMatchingFilterState(
  events: Event[],
  city: CityConfig,
  state: EventFilterState
): Event[] {
  const today = getCityToday(getCityTimeZone(city));
  const rollingWeek = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(today);
    d.setDate(today.getDate() + i);
    return d;
  });
  const basePriceConfig = getCityPriceConfig(city);
  const indexed = indexEvents(events, rollingWeek, basePriceConfig.currencyCode);
  const priceConfig = getEffectivePriceConfig(basePriceConfig, indexed);
  const maxPrice =
    state.maxPrice !== null
      ? Math.min(state.maxPrice, priceConfig.maxPrice)
      : priceConfig.maxPrice;
  const { currentList } = filterAndCountEvents(
    indexed,
    7,
    maxPrice,
    priceConfig,
    state.ages,
    state.times,
    state.activities,
    state.areas,
    '',
    TIME_GROUPS
  );
  return currentList;
}

export function buildEventItemListJsonLd(
  events: Event[],
  city: CityConfig,
  lang: Lang = 'en'
): Record<string, unknown> | null {
  if (events.length === 0) return null;
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    numberOfItems: events.length,
    itemListElement: events.map((event, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: (event.title || '').trim(),
      item:
        lang === 'es'
          ? getEventAbsoluteUrl(city.slug, event).replace(
              `/${city.slug}/`,
              `/es/${city.slug}/`
            )
          : getEventAbsoluteUrl(city.slug, event),
    })),
  };
}
