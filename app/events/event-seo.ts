import {
  type CityConfig,
  getCityCountryCode,
  getCityPriceConfig,
  getCityTimeZone,
} from '../lib/cities';
import type { Event } from '../lib/google-sheets';
import {
  buildScheduleLine,
  getEventDisplayDetails,
  type NextOccurrenceResult,
} from './event-helpers';
import { parseEventPrice } from './price-utils';
import { parseHour } from './time-utils';

export function buildEventMetaDescription(event: Event, city: CityConfig): string {
  const schedule = buildScheduleLine(event);
  const venue = (event.venue || event.location || '').trim();
  const area = (event.area || '').trim();
  const price = (event.price || '').trim();
  const about = (event.about || event.notes || '').replace(/\s+/g, ' ').trim();
  const locationPhrase =
    venue && area && venue.toLowerCase() !== area.toLowerCase()
      ? `${venue} (${area})`
      : venue || area || city.heroLocation;

  const headParts: string[] = [];
  if (schedule && locationPhrase) {
    headParts.push(`${schedule} at ${locationPhrase}`);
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
  const streetAddress = (event.location || '').trim();
  const countryCode = getCityCountryCode(city);

  return {
    '@context': 'https://schema.org',
    '@type': 'Event',
    name: event.title.trim(),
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