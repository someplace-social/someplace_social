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

export function doesRowMatchCity(rowCity: string, city: CityConfig): boolean {
  const rowKey = normalizeCityKey(rowCity);
  if (!rowKey) return false;
  return (
    rowKey === normalizeCityKey(city.sheetTab) ||
    rowKey === normalizeCityKey(city.name) ||
    rowKey === normalizeCityKey(city.slug)
  );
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

    const matchedCity = findCityForIdentifier(city);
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
    });
  }

  return parsed;
}

export async function getAllPageDescriptions(
  revalidateSeconds: number = 60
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

export async function getHomePageCopy(
  revalidateSeconds: number = 60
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
  revalidateSeconds: number = 60
): Promise<{
  mainCopy: PageDescription | null;
  landingPages: PageDescription[];
}> {
  const all = await getAllPageDescriptions(revalidateSeconds);
  const cityRows = all.filter((row) => doesRowMatchCity(row.city, city));
  const mainCopy =
    cityRows.find((row) => !row.isLandingPage && row.slug === 'main') ??
    cityRows.find((row) => !row.isLandingPage) ??
    null;
  const landingPages = cityRows.filter((row) => row.isLandingPage);
  return { mainCopy, landingPages };
}

export async function getPageDescriptionsForCity(
  city: CityConfig,
  revalidateSeconds: number = 60
): Promise<PageDescription[]> {
  const { landingPages } = await getCityPageDescriptions(city, revalidateSeconds);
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