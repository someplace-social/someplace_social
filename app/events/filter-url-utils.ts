import type { CityPriceConfig } from '../lib/cities';

export type EventTypeFilter = 'all' | 'recurring' | 'one-time';

export type EventFilterState = {
  ages: string[];
  activities: string[];
  times: string[];
  areas: string[];
  maxPrice: number | null;
  searchQuery: string;
  tab: 'all' | 'today' | null;
  eventType?: EventTypeFilter;
};

export type FilterLandingPageSummary = {
  slug: string;
  h1: string;
  filters: EventFilterState;
};

export type RawSearchParams =
  | URLSearchParams
  | Record<string, string | string[] | undefined>
  | undefined;

export function createEmptyFilterState(): EventFilterState {
  return {
    ages: [],
    activities: [],
    times: [],
    areas: [],
    maxPrice: null,
    searchQuery: '',
    tab: null,
    eventType: 'all',
  };
}

function dedupeCaseInsensitive(values: string[]): string[] {
  const out: string[] = [];
  for (const val of values) {
    const trimmed = val.trim();
    if (trimmed && !out.some((existing) => existing.toLowerCase() === trimmed.toLowerCase())) {
      out.push(trimmed);
    }
  }
  return out;
}

function parseListValue(raw: string): string[] {
  if (!raw) return [];
  return dedupeCaseInsensitive(raw.split(','));
}

function parsePriceValue(
  raw: string,
  priceConfig?: CityPriceConfig
): number | null {
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) return null;
  if (
    trimmed === 'free' ||
    trimmed === 'gratis' ||
    trimmed === '0' ||
    trimmed === '$0' ||
    trimmed === '0k'
  ) {
    return 0;
  }
  const normalized = trimmed.replace(/^\$\s*/, '').replace(/k$/i, '');
  if (!/^\d+(?:\.\d+)?$/.test(normalized)) return null;
  const parsed = Number(normalized);
  if (!Number.isFinite(parsed) || parsed < 0) return null;
  if (priceConfig && parsed >= priceConfig.maxPrice) {
    return null;
  }
  return parsed;
}

function getParamValues(rawParams: RawSearchParams, key: string): string[] {
  if (!rawParams) return [];
  if (rawParams instanceof URLSearchParams) {
    return rawParams.getAll(key).filter(Boolean);
  }
  const value = rawParams[key];
  if (Array.isArray(value)) return value.filter(Boolean);
  return typeof value === 'string' && value.length > 0 ? [value] : [];
}

function getFirstParam(rawParams: RawSearchParams, key: string): string {
  const vals = getParamValues(rawParams, key);
  return vals.length > 0 ? vals[0] : '';
}

export function hasAnySearchParams(rawParams: RawSearchParams): boolean {
  if (!rawParams) return false;
  if (rawParams instanceof URLSearchParams) {
    return Array.from(rawParams.keys()).length > 0;
  }
  return Object.values(rawParams).some((val) => {
    if (Array.isArray(val)) return val.some((item) => item !== undefined);
    return val !== undefined;
  });
}

export function parseFilterQueryParams(
  rawParams: RawSearchParams,
  priceConfig?: CityPriceConfig
): EventFilterState {
  const state = createEmptyFilterState();
  if (!rawParams) return state;

  state.activities = dedupeCaseInsensitive(
    getParamValues(rawParams, 'activity').flatMap(parseListValue)
  );
  state.ages = dedupeCaseInsensitive(
    getParamValues(rawParams, 'age').flatMap(parseListValue)
  );
  state.areas = dedupeCaseInsensitive(
    getParamValues(rawParams, 'area').flatMap(parseListValue)
  );
  state.times = dedupeCaseInsensitive(
    getParamValues(rawParams, 'time').flatMap(parseListValue)
  );

  const rawPrice = getFirstParam(rawParams, 'price');
  if (rawPrice) {
    state.maxPrice = parsePriceValue(rawPrice, priceConfig);
  }

  const rawSearch =
    getFirstParam(rawParams, 'q') || getFirstParam(rawParams, 'search');
  if (rawSearch) {
    state.searchQuery = rawSearch.trim();
  }

  const rawTab = getFirstParam(rawParams, 'tab').trim().toLowerCase();
  if (rawTab === 'all' || rawTab === 'today') {
    state.tab = rawTab;
  }

  const rawType = getFirstParam(rawParams, 'type').trim().toLowerCase();
  if (rawType === 'one-time' || rawType === 'recurring') {
    state.eventType = rawType;
  }

  return state;
}

export function parseFiltersSpec(
  spec: string,
  priceConfig?: CityPriceConfig
): EventFilterState {
  const state = createEmptyFilterState();
  if (!spec) return state;

  const clauses = spec
    .split(';')
    .map((part) => part.trim())
    .filter(Boolean);

  for (const clause of clauses) {
    const eqIdx = clause.indexOf('=');
    if (eqIdx === -1) continue;
    const rawKey = clause.slice(0, eqIdx).trim().toLowerCase();
    const rawVal = clause.slice(eqIdx + 1).trim();
    if (!rawVal) continue;

    if (rawKey === 'activity' || rawKey === 'activities') {
      state.activities = dedupeCaseInsensitive([
        ...state.activities,
        ...parseListValue(rawVal),
      ]);
    } else if (rawKey === 'age' || rawKey === 'ages') {
      state.ages = dedupeCaseInsensitive([
        ...state.ages,
        ...parseListValue(rawVal),
      ]);
    } else if (rawKey === 'area' || rawKey === 'areas' || rawKey === 'neighborhood') {
      state.areas = dedupeCaseInsensitive([
        ...state.areas,
        ...parseListValue(rawVal),
      ]);
    } else if (rawKey === 'time' || rawKey === 'times') {
      state.times = dedupeCaseInsensitive([
        ...state.times,
        ...parseListValue(rawVal),
      ]);
    } else if (rawKey === 'price') {
      const parsed = parsePriceValue(rawVal, priceConfig);
      if (parsed !== null) {
        state.maxPrice = parsed;
      }
    } else if (rawKey === 'q' || rawKey === 'search') {
      state.searchQuery = rawVal;
    } else if (rawKey === 'tab') {
      const lowerTab = rawVal.toLowerCase();
      if (lowerTab === 'all' || lowerTab === 'today') {
        state.tab = lowerTab;
      }
    }
  }

  return state;
}

export function mergeFilterStates(
  base: EventFilterState,
  overrides: EventFilterState
): EventFilterState {
  return {
    ages: overrides.ages.length > 0 ? overrides.ages : base.ages,
    activities:
      overrides.activities.length > 0 ? overrides.activities : base.activities,
    times: overrides.times.length > 0 ? overrides.times : base.times,
    areas: overrides.areas.length > 0 ? overrides.areas : base.areas,
    maxPrice: overrides.maxPrice !== null ? overrides.maxPrice : base.maxPrice,
    searchQuery: overrides.searchQuery || base.searchQuery,
    tab: overrides.tab ?? base.tab,
    eventType:
      overrides.eventType && overrides.eventType !== 'all'
        ? overrides.eventType
        : base.eventType ?? 'all',
  };
}

export function reconcileFilterValues(
  values: string[],
  availableOptions: string[]
): string[] {
  if (values.length === 0) return [];
  const optionByLower = new Map<string, string>();
  for (const opt of availableOptions) {
    const lower = opt.trim().toLowerCase();
    if (!optionByLower.has(lower)) {
      optionByLower.set(lower, opt);
    }
  }
  return dedupeCaseInsensitive(
    values.map((val) => optionByLower.get(val.trim().toLowerCase()) || val)
  );
}

function sameStringList(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false;
  const setA = new Set(a.map((s) => s.trim().toLowerCase()));
  const setB = new Set(b.map((s) => s.trim().toLowerCase()));
  if (setA.size !== setB.size) return false;
  for (const item of setA) {
    if (!setB.has(item)) return false;
  }
  return true;
}

export function matchesLandingPreset(
  current: Pick<
    EventFilterState,
    'ages' | 'activities' | 'times' | 'areas' | 'maxPrice'
  >,
  preset: EventFilterState
): boolean {
  if (preset.activities.length > 0 && !sameStringList(current.activities, preset.activities)) {
    return false;
  }
  if (preset.ages.length > 0 && !sameStringList(current.ages, preset.ages)) {
    return false;
  }
  if (preset.areas.length > 0 && !sameStringList(current.areas, preset.areas)) {
    return false;
  }
  if (preset.times.length > 0 && !sameStringList(current.times, preset.times)) {
    return false;
  }
  if (preset.maxPrice !== null && current.maxPrice !== preset.maxPrice) {
    return false;
  }
  return true;
}

export function buildFilterSearchParams(
  state: EventFilterState,
  priceConfig: CityPriceConfig,
  options?: {
    defaultTab?: 'all' | 'today';
    omitPreset?: EventFilterState;
  }
): URLSearchParams {
  const params = new URLSearchParams();
  const omit = options?.omitPreset;

  if (
    state.activities.length > 0 &&
    !(omit && omit.activities.length > 0 && sameStringList(state.activities, omit.activities))
  ) {
    params.set('activity', state.activities.join(','));
  }

  if (
    state.maxPrice !== null &&
    state.maxPrice < priceConfig.maxPrice &&
    !(omit && omit.maxPrice !== null && state.maxPrice === omit.maxPrice)
  ) {
    params.set('price', state.maxPrice === 0 ? 'free' : String(state.maxPrice));
  }

  if (
    state.areas.length > 0 &&
    !(omit && omit.areas.length > 0 && sameStringList(state.areas, omit.areas))
  ) {
    params.set('area', state.areas.join(','));
  }

  if (
    state.ages.length > 0 &&
    !(omit && omit.ages.length > 0 && sameStringList(state.ages, omit.ages))
  ) {
    params.set('age', state.ages.join(','));
  }

  if (
    state.times.length > 0 &&
    !(omit && omit.times.length > 0 && sameStringList(state.times, omit.times))
  ) {
    params.set('time', state.times.join(','));
  }

  if (state.searchQuery.trim() && !(omit && omit.searchQuery === state.searchQuery.trim())) {
    params.set('q', state.searchQuery.trim());
  }

  if (
    state.eventType &&
    state.eventType !== 'all' &&
    !(omit && omit.eventType === state.eventType)
  ) {
    params.set('type', state.eventType);
  }

  const defaultTab = options?.defaultTab ?? 'today';
  if (state.tab && state.tab !== defaultTab) {
    params.set('tab', state.tab);
  }

  return params;
}

export function getSingleFilterLandingHref(
  citySlug: string,
  landingPages: FilterLandingPageSummary[],
  dimension: 'activity' | 'age' | 'area' | 'time' | 'price',
  value: string
): string | null {
  if (!citySlug || landingPages.length === 0) return null;
  const targetLower = value.trim().toLowerCase();

  for (const page of landingPages) {
    const f = page.filters;
    if (f.searchQuery) continue;

    if (dimension === 'price') {
      if (
        targetLower === 'free' &&
        f.maxPrice === 0 &&
        f.activities.length === 0 &&
        f.ages.length === 0 &&
        f.areas.length === 0 &&
        f.times.length === 0
      ) {
        return `/${citySlug}/events/${page.slug}`;
      }
      continue;
    }

    if (f.maxPrice !== null) continue;

    const matchSingle = (arr: string[]) =>
      arr.length === 1 && arr[0].trim().toLowerCase() === targetLower;

    if (
      dimension === 'activity' &&
      matchSingle(f.activities) &&
      f.ages.length === 0 &&
      f.areas.length === 0 &&
      f.times.length === 0
    ) {
      return `/${citySlug}/events/${page.slug}`;
    }
    if (
      dimension === 'age' &&
      matchSingle(f.ages) &&
      f.activities.length === 0 &&
      f.areas.length === 0 &&
      f.times.length === 0
    ) {
      return `/${citySlug}/events/${page.slug}`;
    }
    if (
      dimension === 'area' &&
      matchSingle(f.areas) &&
      f.activities.length === 0 &&
      f.ages.length === 0 &&
      f.times.length === 0
    ) {
      return `/${citySlug}/events/${page.slug}`;
    }
    if (
      dimension === 'time' &&
      matchSingle(f.times) &&
      f.activities.length === 0 &&
      f.ages.length === 0 &&
      f.areas.length === 0
    ) {
      return `/${citySlug}/events/${page.slug}`;
    }
  }

  return null;
}