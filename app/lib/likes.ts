'use client';
import { useSyncExternalStore } from 'react';

// Liked events live only in this browser (no account). Clearing site
// data / browser history removes them; nothing is sent to a server.
export const LIKES_STORAGE_KEY = 'sps-liked-events-v1';
const CHANGE_EVENT = 'sps-likes-changed';

export interface LikedEventRef {
  id: string;
  citySlug: string;
}

// Multi-day events expand into one row per day with ids like
// "DENV0123-mon". A like applies to the whole event, so store and
// match on the base id.
const DAY_SUFFIX = /-(mon|tue|tues|wed|thu|thur|thurs|fri|sat|sun)$/i;
export function baseEventId(id: string): string {
  return (id || '').trim().replace(DAY_SUFFIX, '');
}

export function parseLikes(raw: string | null): LikedEventRef[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<string>();
    const likes: LikedEventRef[] = [];
    for (const item of parsed) {
      if (!item || typeof item !== 'object') continue;
      const { id, citySlug } = item as Record<string, unknown>;
      if (typeof id !== 'string' || typeof citySlug !== 'string') continue;
      const ref = { id: baseEventId(id), citySlug: citySlug.trim() };
      if (!ref.id || !ref.citySlug) continue;
      const key = `${ref.citySlug}:${ref.id}`;
      if (seen.has(key)) continue;
      seen.add(key);
      likes.push(ref);
    }
    return likes;
  } catch {
    return [];
  }
}

let cache: LikedEventRef[] | null = null;
let cacheRaw: string | null | undefined;

function readLikes(): LikedEventRef[] {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(LIKES_STORAGE_KEY);
  } catch {
    raw = null; // private mode / storage blocked: act as no likes
  }
  if (cache && raw === cacheRaw) return cache;
  cacheRaw = raw;
  cache = parseLikes(raw);
  return cache;
}

const EMPTY: LikedEventRef[] = [];

function subscribe(onChange: () => void): () => void {
  const handler = () => onChange();
  window.addEventListener(CHANGE_EVENT, handler);
  window.addEventListener('storage', handler);
  return () => {
    window.removeEventListener(CHANGE_EVENT, handler);
    window.removeEventListener('storage', handler);
  };
}

export function useLikes(): LikedEventRef[] {
  return useSyncExternalStore(subscribe, readLikes, () => EMPTY);
}

export function isLiked(
  likes: LikedEventRef[],
  citySlug: string,
  eventId: string
): boolean {
  const base = baseEventId(eventId);
  return likes.some((l) => l.citySlug === citySlug && l.id === base);
}

export function toggleLike(citySlug: string, eventId: string): void {
  const base = baseEventId(eventId);
  if (!base || !citySlug) return;
  const current = readLikes();
  const next = isLiked(current, citySlug, base)
    ? current.filter((l) => !(l.citySlug === citySlug && l.id === base))
    : [...current, { id: base, citySlug }];
  cache = next;
  try {
    const raw = JSON.stringify(next);
    window.localStorage.setItem(LIKES_STORAGE_KEY, raw);
    cacheRaw = raw;
  } catch {
    // Storage unavailable (private mode): keep the like for this
    // session only instead of failing.
    cacheRaw = undefined;
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}
