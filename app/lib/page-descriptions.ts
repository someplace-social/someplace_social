import {
  type EventFilterState,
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

      if (!city || !slug || slug.includes('/') || !filtersRaw || (!title && !h1)) {
        continue;
      }

      const dedupeKey = `${normalizeCityKey(city)}:${slug}`;
      if (seenKeys.has(dedupeKey)) continue;
      seenKeys.add(dedupeKey);

      const matchedCity = findCityForIdentifier(city);
      const priceConfig = getCityPriceConfig(matchedCity);

      parsed.push({
        city,
        slug,
        title: title || h1,
        h1: h1 || title,
        intro,
        filtersRaw,
        filters: parseFiltersSpec(filtersRaw, priceConfig),
      });
    }

    return parsed;
  } catch (error) {
    console.warn('[Someplace Social] Failed to fetch Page Descriptions:', error);
    return [];
  }
}

export async function getPageDescriptionsForCity(
  city: CityConfig,
  revalidateSeconds: number = 60
): Promise<PageDescription[]> {
  const all = await getAllPageDescriptions(revalidateSeconds);
  return all.filter((row) => doesRowMatchCity(row.city, city));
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
  return rows.find((row) => row.slug === normalized) ?? null;
}