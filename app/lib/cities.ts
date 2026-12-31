export type CityPriceConfig = {
  currencyCode: string;
  currencySymbol: string;
  unitSuffix: string;
  maxPrice: number;
  step: number;
  underValue: number;
  underLabel: string;
  midLabel: string;
};

export type CityAlertBanner = {
  message: string;
  linkText?: string;
  linkHref?: string;
};

export type CityConfig = {
  slug: string;
  name: string;
  region: string;
  countryCode?: string;
  heroLocation: string;
  timeZone: string;
  sheetTab: string;
  sheetGid?: string;
  spreadsheetId?: string;
  csvUrl?: string;
  introTitle?: string;
  introDescription?: string;
  priceConfig?: CityPriceConfig;
  alertBanner?: CityAlertBanner;
  unlisted?: boolean;
  // Extra sheet tab whose rows merge into this city's events (test pages
  // use it to layer one-time events over a live recurring tab).
  mergeSheetTab?: string;
  mergeSheetGid?: string;
  // Page/data revalidate override in seconds. One-time-event pages set a
  // short window so same-day adds appear quickly; default is 8 hours.
  revalidateSeconds?: number;
  // Prototype (2026-12-31): show All / Recurring / One-time filter.
  // Only pages mixing one-time events set this; others unchanged.
  showOneTimeFilter?: boolean;
};

export const DEFAULT_REVALIDATE_SECONDS = 28800;

export function getCityRevalidateSeconds(city?: CityConfig): number {
  return city?.revalidateSeconds ?? DEFAULT_REVALIDATE_SECONDS;
}

export const SITE_URL = 'https://www.someplacesocial.org';
export const MAIN_SPREADSHEET_ID = '1dI6cIB28uxBDz9Vq6B4H9l2N2iu1ayTBkPDCkiWsHsU';

export const CITIES: Record<string, CityConfig> = {
  'medellin-colombia': {
    slug: 'medellin-colombia',
    name: 'Medellín',
    region: 'Colombia',
    countryCode: 'CO',
    heroLocation: 'Medellín, Colombia',
    timeZone: 'America/Bogota',
    sheetTab: 'Medellin',
    sheetGid: '0',
    spreadsheetId: MAIN_SPREADSHEET_ID,
    introTitle: 'Medellín Community Listings',
    introDescription:
      'Regular community events, weekly activities, and recurring meetups all in one place. Find traveler friendly language exchanges, free salsa classes, fun parties, and other stuff to do in Medellín, Colombia.',
    priceConfig: {
      currencyCode: 'COP',
      currencySymbol: '$',
      unitSuffix: 'k',
      maxPrice: 100,
      step: 5,
      underValue: 20,
      underLabel: 'Up to 20k',
      midLabel: '50k',
    },
  },
  'fort-collins-colorado': {
    slug: 'fort-collins-colorado',
    name: 'Fort Collins',
    region: 'Colorado',
    countryCode: 'US',
    heroLocation: 'Fort Collins, Colorado',
    timeZone: 'America/Denver',
    sheetTab: 'Fort Collins',
    sheetGid: '466758538',
    spreadsheetId: MAIN_SPREADSHEET_ID,
    introTitle: 'Fort Collins Community Listings',
    introDescription:
      'Regular community events, weekly activities, and recurring meetups all in one place. Find local pub trivia, live music jams, board game nights, open mics, and other stuff to do in Fort Collins, Colorado.',
    priceConfig: {
      currencyCode: 'USD',
      currencySymbol: '$',
      unitSuffix: '',
      maxPrice: 50,
      step: 5,
      underValue: 10,
      underLabel: 'Up to $10',
      midLabel: '$25',
    },
  },
  'boulder-colorado': {
    slug: 'boulder-colorado',
    name: 'Boulder',
    region: 'Colorado',
    countryCode: 'US',
    heroLocation: 'Boulder, Colorado',
    timeZone: 'America/Denver',
    sheetTab: 'Boulder',
    sheetGid: '1561063447',
    spreadsheetId: MAIN_SPREADSHEET_ID,
    introTitle: 'Boulder Community Listings',
    introDescription:
      'Regular community events, weekly activities, and recurring meetups all in one place. Find local pub trivia, book clubs, board game nights, dance socials, and other stuff to do in Boulder, Colorado.',
  },
  'denver-colorado': {
    slug: 'denver-colorado',
    name: 'Denver',
    region: 'Colorado',
    countryCode: 'US',
    heroLocation: 'Denver, Colorado',
    timeZone: 'America/Denver',
    sheetTab: 'Denver',
    sheetGid: '1951380585',
    spreadsheetId: MAIN_SPREADSHEET_ID,
    introTitle: 'Denver Community Listings',
    introDescription:
      'Regular community events, weekly activities, and recurring meetups all in one place. Find local pub trivia, book clubs, board game nights, dance socials, and other stuff to do in Denver, Colorado.',
  },
  // Test page (2026-12-21): Medellín recurring events plus one-time events
  // from the TEST Medellin tab. Unlisted and noindex; delete this entry,
  // the sheet tab, and the test-medellin-nightly job to remove it.
  'medellin-preview-a1qoypa9': {
    slug: 'medellin-preview-a1qoypa9',
    name: 'Medellín (Custom)',
    region: 'Colombia',
    countryCode: 'CO',
    heroLocation: 'Medellín, Colombia',
    timeZone: 'America/Bogota',
    sheetTab: 'TEST Medellin',
    sheetGid: '823637100',
    mergeSheetTab: 'Medellin',
    mergeSheetGid: '0',
    spreadsheetId: MAIN_SPREADSHEET_ID,
    unlisted: true,
    revalidateSeconds: 900,
    showOneTimeFilter: true,
    introTitle: 'Medellín (Custom) Community Listings',
    introDescription:
      'Custom page: regular community events plus one-time shows, DJ nights, and special events in Medellín, Colombia.',
  },
};

export const DEFAULT_USD_PRICE_CONFIG: CityPriceConfig = {
  currencyCode: 'USD',
  currencySymbol: '$',
  unitSuffix: '',
  maxPrice: 50,
  step: 5,
  underValue: 10,
  underLabel: 'Up to $10',
  midLabel: '$25',
};

function isColombiaCity(city?: CityConfig): boolean {
  return Boolean(
    city?.region?.toLowerCase().includes('colombia') ||
      city?.slug?.includes('colombia')
  );
}

export function getCityPriceConfig(city?: CityConfig): CityPriceConfig {
  if (city?.priceConfig) return city.priceConfig;
  if (isColombiaCity(city)) return CITIES['medellin-colombia'].priceConfig!;
  return DEFAULT_USD_PRICE_CONFIG;
}

export function getCityTimeZone(city?: CityConfig): string {
  if (city?.timeZone) return city.timeZone;
  return isColombiaCity(city) ? 'America/Bogota' : 'America/Denver';
}

export function getCityCountryCode(city?: CityConfig): string | undefined {
  if (city?.countryCode) return city.countryCode;
  if (isColombiaCity(city)) return 'CO';
  return city ? 'US' : undefined;
}

export function getCityBySlug(slug: string): CityConfig | undefined {
  if (!slug) return undefined;
  return CITIES[slug.toLowerCase().trim()];
}

export function getAllCitySlugs(): string[] {
  return Object.keys(CITIES);
}

export function getAllCities(): CityConfig[] {
  return Object.values(CITIES).sort((a, b) => a.name.localeCompare(b.name));
}

export function getListedCities(): CityConfig[] {
  return getAllCities().filter((city) => !city.unlisted);
}
