import { SITE_URL } from '../lib/cities';
import type { Event } from '../lib/google-sheets';

export type EventResolutionResult = {
  event: Event;
  canonicalSlug: string;
  isCanonical: boolean;
};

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
  if (idPart && titleSlug) return `${titleSlug}-${idPart}`;
  if (idPart) return `event-${idPart}`;
  return titleSlug || 'event';
}

export function getEventPath(
  citySlug: string,
  event: Pick<Event, 'id' | 'title'>
): string {
  return `/${citySlug}/events/${getEventSlug(event)}`;
}

export function getEventAbsoluteUrl(
  citySlug: string,
  event: Pick<Event, 'id' | 'title'>
): string {
  return `${SITE_URL}${getEventPath(citySlug, event)}`;
}

function resolveResult(
  event: Event,
  normalizedSlug: string,
  forceCanonical?: boolean
): EventResolutionResult {
  const canonicalSlug = getEventSlug(event);
  return {
    event,
    canonicalSlug,
    isCanonical: forceCanonical ?? canonicalSlug === normalizedSlug,
  };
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

  const exactMatch = events.find((ev) => getEventSlug(ev) === normalizedSlug);
  if (exactMatch) return resolveResult(exactMatch, normalizedSlug, true);

  const bareIdMatch = events.find((ev) => normalizeEventId(ev.id) === normalizedSlug);
  if (bareIdMatch) return resolveResult(bareIdMatch, normalizedSlug, false);

  const lastDashIdx = normalizedSlug.lastIndexOf('-');
  const trailingId =
    lastDashIdx !== -1 && lastDashIdx < normalizedSlug.length - 1
      ? normalizedSlug.slice(lastDashIdx + 1)
      : '';

  if (trailingId) {
    const exactTrailing = events.find((ev) => normalizeEventId(ev.id) === trailingId);
    if (exactTrailing) return resolveResult(exactTrailing, normalizedSlug);
  }

  let bestHyphenatedMatch: Event | null = null;
  let bestIdLen = 0;
  for (const ev of events) {
    const normId = normalizeEventId(ev.id);
    if (normId && normId.includes('-') && normalizedSlug.endsWith(`-${normId}`)) {
      if (normId.length > bestIdLen) {
        bestHyphenatedMatch = ev;
        bestIdLen = normId.length;
      }
    }
  }
  if (bestHyphenatedMatch) return resolveResult(bestHyphenatedMatch, normalizedSlug);

  const barePrefixMatch = events.find((ev) => {
    const normId = normalizeEventId(ev.id);
    return Boolean(normId) && normId.startsWith(`${normalizedSlug}-`);
  });
  if (barePrefixMatch) return resolveResult(barePrefixMatch, normalizedSlug, false);

  if (trailingId) {
    const trailingPrefixMatch = events.find((ev) => {
      const normId = normalizeEventId(ev.id);
      return Boolean(normId) && normId.startsWith(`${trailingId}-`);
    });
    if (trailingPrefixMatch) return resolveResult(trailingPrefixMatch, normalizedSlug, false);
  }

  const idLessTitleMatch = events.find(
    (ev) => !normalizeEventId(ev.id) && slugifyText(ev.title) === normalizedSlug
  );
  if (idLessTitleMatch) return resolveResult(idLessTitleMatch, normalizedSlug);

  if (!/-\d+$/.test(normalizedSlug)) {
    const titleMatch = events.find((ev) => slugifyText(ev.title) === normalizedSlug);
    if (titleMatch) return resolveResult(titleMatch, normalizedSlug);
  }

  return null;
}