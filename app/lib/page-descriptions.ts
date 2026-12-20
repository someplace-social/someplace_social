import { unstable_cache } from 'next/cache';
import {
  type EventFilterState,
  createEmptyFilterState,
  parseFiltersSpec,
} from '../events/filter-url-utils';
import {
  type CityConfig,
  MAIN_SPREADSHEET_ID,
  getAllCities,
  getCityPriceConfig,
} from './cities';
import type { Lang } from './i18n';
import { fetchSheetTabRows, normalizeHeader } from './sheet-parser';

export const PAGE_DESCRIPTIONS_TAB = 'Page Descriptions';

export type PageDescription = {
  city: string;
  slug: string;
  title: string;
  h1: string;
  intro: string;
  filtersRaw: string;
  filters: EventFilterState;
  isLandingPage: boolean;
  lang: Lang;
};

const HEADER_ALIASES: Record<string, string[]> = {
  city: ['city', 'cityname'],
  slug: ['slug', 'urlslug', 'path'],
  title: ['title', 'metatitle', 'pagetitle', 'seotitle'],
  h1: ['h1', 'heading', 'headline'],
  intro: ['intro', 'description', 'metadescription', 'summary'],
  filters: ['filters', 'filter', 'filterspec', 'rules'],
};

function normalizeCityKey(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '');
}

function normalizeLandingSlug(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/^\/+|\/+$/g, '')
    .replace(/\s+/g, '-');
}

function findCityForIdentifier(cityLabel: string): CityConfig | undefined {
  const key = normalizeCityKey(cityLabel);
  if (!key) return undefined;
  return getAllCities().find(
    (c) =>
      normalizeCityKey(c.sheetTab) === key ||
      normalizeCityKey(c.name) === key ||
      normalizeCityKey(c.slug) === key
  );
}

/**
 * Spanish rows carry the city label with an " ES" suffix (e.g. "Medellin ES").
 * Returns the language a row is written in; unmatched labels default to en.
 */
export function langForCityLabel(cityLabel: string): Lang {
  if (findCityForIdentifier(cityLabel)) return 'en';
  const key = normalizeCityKey(cityLabel);
  if (key.endsWith('es') && findCityForIdentifier(key.slice(0, -2))) {
    return 'es';
  }
  return 'en';
}

export function doesRowMatchCity(rowCity: string, city: CityConfig): boolean {
  const rowKey = normalizeCityKey(rowCity);
  if (!rowKey) return false;
  const matches = (key: string) =>
    key === normalizeCityKey(city.sheetTab) ||
    key === normalizeCityKey(city.name) ||
    key === normalizeCityKey(city.slug);
  if (matches(rowKey)) return true;
  // Spanish rows ("Medellin ES") belong to the same city.
  return rowKey.endsWith('es') && matches(rowKey.slice(0, -2));
}

export function parsePageDescriptionRows(rows: string[][]): PageDescription[] {
  if (rows.length < 2) {
    return [];
  }

  const headerRow = rows[0].map(normalizeHeader);
  const headerIndexMap: Record<string, number> = {};
  for (const field of Object.keys(HEADER_ALIASES)) {
    const idx = headerRow.findIndex((h) => HEADER_ALIASES[field].includes(h));
    if (idx !== -1) {
      headerIndexMap[field] = idx;
    }
  }

  if (
    headerIndexMap.city === undefined ||
    headerIndexMap.slug === undefined ||
    headerIndexMap.filters === undefined
  ) {
    return [];
  }

  const parsed: PageDescription[] = [];
  const seenKeys = new Set<string>();

  for (const row of rows.slice(1)) {
    const getVal = (field: string): string => {
      const idx = headerIndexMap[field];
      return idx !== undefined && idx < row.length ? (row[idx] || '').trim() : '';
    };

    const city = getVal('city');
    const slug = normalizeLandingSlug(getVal('slug'));
    const title = getVal('title');
    const h1 = getVal('h1') || title;
    const intro = getVal('intro');
    const filtersRaw = getVal('filters');

    if (!city || !slug || slug.includes('/') || (!title && !h1)) {
      continue;
    }

    const dedupeKey = `${normalizeCityKey(city)}:${slug}`;
    if (seenKeys.has(dedupeKey)) continue;
    seenKeys.add(dedupeKey);

    const lang = langForCityLabel(city);
    const matchedCity =
      findCityForIdentifier(city) ??
      (lang === 'es'
        ? findCityForIdentifier(normalizeCityKey(city).slice(0, -2))
        : undefined);
    const priceConfig = getCityPriceConfig(matchedCity);
    const isLandingPage = Boolean(filtersRaw);

    parsed.push({
      city,
      slug,
      title: title || h1,
      h1: h1 || title,
      intro,
      filtersRaw,
      filters: isLandingPage
        ? parseFiltersSpec(filtersRaw, priceConfig)
        : createEmptyFilterState(),
      isLandingPage,
      lang,
    });
  }

  return parsed;
}

async function loadAllPageDescriptions(
  revalidateSeconds: number = 14400
): Promise<PageDescription[]> {
  try {
    const rows = await fetchSheetTabRows(
      {
        spreadsheetId: MAIN_SPREADSHEET_ID,
        sheetTab: PAGE_DESCRIPTIONS_TAB,
      },
      revalidateSeconds
    );
    return parsePageDescriptionRows(rows);
  } catch (error) {
    console.warn('[Someplace Social] Failed to fetch Page Descriptions:', error);
    return [];
  }
}


// Cache parsed page descriptions for the same reason as getEvents: dynamic
// pages would otherwise re-parse this sheet on every visit. Empty results
// throw so a sheet outage is never cached.
export async function getAllPageDescriptions(
  revalidateSeconds: number = 14400
): Promise<PageDescription[]> {
  if (process.env.NODE_ENV === 'development') {
    return loadAllPageDescriptions(revalidateSeconds);
  }
  try {
    return await unstable_cache(
      async () => {
        const rows = await loadAllPageDescriptions(revalidateSeconds);
        if (rows.length === 0) {
          throw new Error('No page descriptions loaded');
        }
        return rows;
      },
      ['page-descriptions', MAIN_SPREADSHEET_ID],
      { revalidate: revalidateSeconds }
    )();
  } catch {
    return [];
  }
}

export async function getHomePageCopy(
  revalidateSeconds: number = 14400
): Promise<PageDescription | null> {
  const all = await getAllPageDescriptions(revalidateSeconds);
  return (
    all.find(
      (row) =>
        !row.isLandingPage &&
        normalizeCityKey(row.city) === 'home' &&
        row.slug === 'home'
    ) ??
    all.find(
      (row) => !row.isLandingPage && normalizeCityKey(row.city) === 'home'
    ) ??
    null
  );
}

export async function getCityPageDescriptions(
  city: CityConfig,
  revalidateSeconds: number = 14400,
  lang: Lang = 'en'
): Promise<{
  mainCopy: PageDescription | null;
  landingPages: PageDescription[];
}> {
  const all = await getAllPageDescriptions(revalidateSeconds);
  const cityRows = all.filter(
    (row) => row.lang === lang && doesRowMatchCity(row.city, city)
  );
  const mainCopy =
    cityRows.find((row) => !row.isLandingPage && row.slug === 'main') ??
    cityRows.find((row) => !row.isLandingPage) ??
    null;
  const landingPages = cityRows.filter((row) => row.isLandingPage);
  return { mainCopy, landingPages };
}

export async function getPageDescriptionsForCity(
  city: CityConfig,
  revalidateSeconds: number = 14400,
  lang: Lang = 'en'
): Promise<PageDescription[]> {
  const { landingPages } = await getCityPageDescriptions(city, revalidateSeconds, lang);
  return landingPages;
}

export function matchPageDescriptionBySlug(
  rows: PageDescription[],
  rawSlug: string
): PageDescription | null {
  if (!rawSlug || rows.length === 0) return null;
  let decoded = rawSlug;
  try {
    decoded = decodeURIComponent(rawSlug);
  } catch {
  }
  const normalized = normalizeLandingSlug(decoded);
  if (!normalized) return null;
  return rows.find((row) => row.isLandingPage && row.slug === normalized) ?? null;
}