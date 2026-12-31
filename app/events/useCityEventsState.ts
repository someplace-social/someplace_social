'use client';
import {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { useRouter } from 'next/navigation';
import {
  type CityConfig,
  getCityPriceConfig,
  getCityTimeZone,
} from '../lib/cities';
import {
  type Lang,
  dayNamesLong,
  eventsBasePath,
  monthNamesShort,
  ui,
} from '../lib/i18n';
import type { Event } from '../lib/google-sheets';
import { getCityToday } from './day-utils';
import {
  TIME_GROUPS,
  TIME_RANGE_LABELS,
  filterAndCountEvents,
  getEffectiveSelectedValues,
  indexEvents,
  isOneTimeEvent,
} from './event-filter';
import { groupEventsForDirectory } from './event-helpers';
import {
  buildFilterSearchParams,
  matchesLandingPreset,
  mergeFilterStates,
  parseFilterQueryParams,
  reconcileFilterValues,
  type EventFilterState,
  type EventTypeFilter,
  type FilterLandingPageSummary,
} from './filter-url-utils';
import { getEffectivePriceConfig } from './price-utils';
import { getEventSlug, resolveEventBySlug } from './slug-utils';

export { TIME_GROUPS, TIME_RANGE_LABELS };

const emptySubscribe = () => () => {};
const ALL_EVENTS_IDX = 7;

function toggleInArray(prev: string[], value: string): string[] {
  const lower = value.trim().toLowerCase();
  return prev.some((item) => item.trim().toLowerCase() === lower)
    ? prev.filter((item) => item.trim().toLowerCase() !== lower)
    : [...prev, value];
}

export interface UseCityEventsStateOptions {
  initialTab?: string;
  initialFilters?: EventFilterState;
  activeLandingPage?: FilterLandingPageSummary | null;
  lang?: Lang;
}

export function useCityEventsState(
  city: CityConfig,
  allEvents: Event[],
  options: UseCityEventsStateOptions = {}
) {
  const {
    initialTab,
    initialFilters,
    activeLandingPage = null,
    lang = 'en',
  } = options;
  const router = useRouter();

  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const basePriceConfig = useMemo(() => getCityPriceConfig(city), [city]);
  const timeZone = useMemo(() => getCityTimeZone(city), [city]);

  const ages = useMemo(() => {
    const map = new Map<string, string>();
    allEvents.forEach((ev) => {
      const ageList = ev.ages?.length ? ev.ages : ev.age ? [ev.age] : [];
      ageList.forEach((ageVal) => {
        const trimmed = ageVal.trim();
        if (trimmed && !map.has(trimmed.toLowerCase())) {
          map.set(trimmed.toLowerCase(), trimmed);
        }
      });
    });
    return Array.from(map.values()).sort((a, b) => {
      const aAll = /^all\s*ages?$/i.test(a);
      const bAll = /^all\s*ages?$/i.test(b);
      if (aAll !== bAll) return aAll ? -1 : 1;
      return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
    });
  }, [allEvents]);

  const activities = useMemo(() => {
    const counts = new Map<string, number>();
    allEvents.forEach((ev) => {
      ev.activities.forEach((act) => {
        const trimmed = act.trim();
        if (trimmed) counts.set(trimmed, (counts.get(trimmed) || 0) + 1);
      });
    });
    return Array.from(counts.keys()).sort((a, b) => {
      const diff = (counts.get(b) || 0) - (counts.get(a) || 0);
      return diff !== 0 ? diff : a.localeCompare(b);
    });
  }, [allEvents]);

  const areas = useMemo(() => {
    const set = new Set<string>();
    allEvents.forEach((ev) => {
      const trimmed = ev.area?.trim() || '';
      if (trimmed.length > 0 && trimmed.length < 35) set.add(trimmed);
    });
    return Array.from(set).sort();
  }, [allEvents]);

  const timeOptionNames = useMemo(() => TIME_GROUPS.map((g) => g.name), []);
  const defaultDayIdx = activeLandingPage ? ALL_EVENTS_IDX : 0;

  const [activeDayIdx, setActiveDayIdx] = useState(() => {
    if (initialFilters?.tab === 'all' || initialTab === 'all') {
      return ALL_EVENTS_IDX;
    }
    if (initialFilters?.tab === 'today') {
      return 0;
    }
    return defaultDayIdx;
  });
  const [searchQuery, setSearchQueryState] = useState(
    () => initialFilters?.searchQuery || ''
  );
  const deferredSearchQuery = useDeferredValue(searchQuery);
  const [selectedMaxPrice, setSelectedMaxPrice] = useState<{
    citySlug: string;
    value: number;
  } | null>(() =>
    initialFilters?.maxPrice !== null && initialFilters?.maxPrice !== undefined
      ? { citySlug: city.slug, value: initialFilters.maxPrice }
      : null
  );
  const [selectedAges, setSelectedAges] = useState<string[]>(() =>
    reconcileFilterValues(initialFilters?.ages || [], ages)
  );
  const [selectedTimes, setSelectedTimes] = useState<string[]>(() =>
    reconcileFilterValues(initialFilters?.times || [], timeOptionNames)
  );
  const [selectedActivities, setSelectedActivities] = useState<string[]>(() =>
    reconcileFilterValues(initialFilters?.activities || [], activities)
  );
  const [selectedAreas, setSelectedAreas] = useState<string[]>(() =>
    reconcileFilterValues(initialFilters?.areas || [], areas)
  );
  const showOneTimeFilter = Boolean(city.showOneTimeFilter);
  const [eventType, setEventTypeState] = useState<EventTypeFilter>(() =>
    showOneTimeFilter ? initialFilters?.eventType ?? 'all' : 'all'
  );
  const eventTypeCounts = useMemo(() => {
    let oneTime = 0;
    allEvents.forEach((ev) => {
      if (isOneTimeEvent(ev)) oneTime++;
    });
    return { all: allEvents.length, recurring: allEvents.length - oneTime, oneTime };
  }, [allEvents]);
  const [openEventId, setOpenEventId] = useState<string | null>(null);
  const pendingScrollIdRef = useRef<string | null>(null);
  const handledInitialHashRef = useRef<string | null>(null);
  const userMutatedRef = useRef(false);

  const effectiveAges = useMemo(
    () => getEffectiveSelectedValues(selectedAges, ages),
    [selectedAges, ages]
  );
  const effectiveTimes = useMemo(
    () => getEffectiveSelectedValues(selectedTimes, timeOptionNames),
    [selectedTimes, timeOptionNames]
  );
  const effectiveActivities = useMemo(
    () => getEffectiveSelectedValues(selectedActivities, activities),
    [selectedActivities, activities]
  );
  const effectiveAreas = useMemo(
    () => getEffectiveSelectedValues(selectedAreas, areas),
    [selectedAreas, areas]
  );

  const eventKeyMap = useMemo(() => {
    const map = new Map<Event, string>();
    const seen = new Map<string, number>();
    allEvents.forEach((ev) => {
      const base = getEventSlug(ev);
      const count = seen.get(base) || 0;
      seen.set(base, count + 1);
      map.set(ev, count === 0 ? base : `${base}-${count}`);
    });
    return map;
  }, [allEvents]);

  const rollingWeek = useMemo(() => {
    const today = getCityToday(timeZone);
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(today);
      d.setDate(today.getDate() + i);
      return d;
    });
  }, [timeZone]);

  const indexedEvents = useMemo(
    () => indexEvents(allEvents, rollingWeek, basePriceConfig.currencyCode),
    [allEvents, rollingWeek, basePriceConfig.currencyCode]
  );

  const priceConfig = useMemo(
    () => getEffectivePriceConfig(basePriceConfig, indexedEvents),
    [basePriceConfig, indexedEvents]
  );

  const maxPrice =
    selectedMaxPrice && selectedMaxPrice.citySlug === city.slug
      ? Math.min(selectedMaxPrice.value, priceConfig.maxPrice)
      : priceConfig.maxPrice;

  const hasSelectedPriceCap =
    selectedMaxPrice !== null &&
    selectedMaxPrice.citySlug === city.slug &&
    (selectedMaxPrice.value === 0 || maxPrice < priceConfig.maxPrice);

  const syncEventHash = useCallback((slug: string | null) => {
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    const nextHash = slug ? `#${slug}` : '';
    if (url.hash === nextHash) return;
    url.hash = nextHash;
    window.history.replaceState(
      window.history.state,
      '',
      `${url.pathname}${url.search}${url.hash}`
    );
  }, []);

  const openEventFromHash = useCallback(
    (clearIfEmpty: boolean) => {
      if (typeof window === 'undefined') return;
      const rawHash = window.location.hash.replace(/^#/, '').trim();
      if (!rawHash) {
        if (clearIfEmpty) setOpenEventId(null);
        return;
      }
      const resolved = resolveEventBySlug(allEvents, rawHash);
      if (!resolved) return;
      const targetIdx = allEvents.indexOf(resolved.event);
      const indexedTarget = targetIdx >= 0 ? indexedEvents[targetIdx] : null;
      const firstActiveDayIdx = indexedTarget
        ? indexedTarget.activeDays.findIndex(Boolean)
        : -1;
      const key = eventKeyMap.get(resolved.event) || resolved.canonicalSlug;
      setActiveDayIdx((prevDay) => {
        if (prevDay === ALL_EVENTS_IDX) return ALL_EVENTS_IDX;
        if (indexedTarget && indexedTarget.activeDays[prevDay]) return prevDay;
        return firstActiveDayIdx >= 0 ? firstActiveDayIdx : prevDay;
      });
      setOpenEventId(key);
      syncEventHash(resolved.canonicalSlug);
      pendingScrollIdRef.current = `event-card-${key}`;
    },
    [allEvents, eventKeyMap, indexedEvents, syncEventHash]
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    let rafId: number | null = null;
    if (handledInitialHashRef.current !== city.slug) {
      rafId = window.requestAnimationFrame(() => {
        handledInitialHashRef.current = city.slug;
        openEventFromHash(false);
      });
    }
    const handleHashChange = () => openEventFromHash(true);
    window.addEventListener('hashchange', handleHashChange);
    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener('hashchange', handleHashChange);
    };
  }, [city.slug, openEventFromHash]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handlePopState = () => {
      const urlParams = new URLSearchParams(window.location.search);
      const parsedQuery = parseFilterQueryParams(urlParams, priceConfig);
      const effective = activeLandingPage
        ? mergeFilterStates(activeLandingPage.filters, parsedQuery)
        : parsedQuery;

      userMutatedRef.current = false;
      setSelectedAges(reconcileFilterValues(effective.ages, ages));
      setSelectedTimes(reconcileFilterValues(effective.times, timeOptionNames));
      setSelectedActivities(
        reconcileFilterValues(effective.activities, activities)
      );
      setSelectedAreas(reconcileFilterValues(effective.areas, areas));
      setSearchQueryState(effective.searchQuery);
      setEventTypeState(showOneTimeFilter ? effective.eventType ?? 'all' : 'all');
      setSelectedMaxPrice(
        effective.maxPrice !== null
          ? { citySlug: city.slug, value: effective.maxPrice }
          : null
      );
      if (effective.tab === 'all') setActiveDayIdx(ALL_EVENTS_IDX);
      else if (effective.tab === 'today') setActiveDayIdx(0);
      else setActiveDayIdx(defaultDayIdx);
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [
    activeLandingPage,
    activities,
    ages,
    areas,
    city.slug,
    defaultDayIdx,
    priceConfig,
    showOneTimeFilter,
    timeOptionNames,
  ]);

  useEffect(() => {
    if (typeof window === 'undefined' || !userMutatedRef.current) return;

    const currentState: EventFilterState = {
      ages: effectiveAges,
      activities: effectiveActivities,
      times: effectiveTimes,
      areas: effectiveAreas,
      maxPrice: hasSelectedPriceCap ? maxPrice : null,
      searchQuery,
      tab:
        activeDayIdx === ALL_EVENTS_IDX
          ? 'all'
          : activeDayIdx === 0
          ? 'today'
          : null,
      eventType,
    };

    if (
      activeLandingPage &&
      !matchesLandingPreset(currentState, activeLandingPage.filters)
    ) {
      const nextParams = buildFilterSearchParams(currentState, priceConfig, {
        defaultTab: 'today',
      });
      const qs = nextParams.toString();
      const targetPath = `${eventsBasePath(city.slug, lang)}${qs ? `?${qs}` : ''}`;
      userMutatedRef.current = false;
      router.replace(targetPath, { scroll: false });
      return;
    }

    const nextParams = buildFilterSearchParams(currentState, priceConfig, {
      defaultTab: activeLandingPage ? 'all' : 'today',
      omitPreset: activeLandingPage?.filters,
    });
    const nextSearch = nextParams.toString() ? `?${nextParams.toString()}` : '';
    const nextUrl = `${window.location.pathname}${nextSearch}${window.location.hash}`;
    const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (nextUrl !== currentUrl) {
      window.history.replaceState(window.history.state, '', nextUrl);
    }
  }, [
    activeDayIdx,
    activeLandingPage,
    city.slug,
    lang,
    effectiveActivities,
    effectiveAges,
    effectiveAreas,
    effectiveTimes,
    eventType,
    hasSelectedPriceCap,
    maxPrice,
    priceConfig,
    router,
    searchQuery,
  ]);

  useEffect(() => {
    if (!pendingScrollIdRef.current) return;
    const el = document.getElementById(pendingScrollIdRef.current);
    if (!el) return;
    pendingScrollIdRef.current = null;
    const rafId = window.requestAnimationFrame(() => {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [activeDayIdx, openEventId]);

  const isAllEventsTab = activeDayIdx === ALL_EVENTS_IDX;
  const activeDate = isAllEventsTab
    ? rollingWeek[0]
    : rollingWeek[activeDayIdx] || rollingWeek[0];

  const setSearchQuery = useCallback((q: string) => {
    userMutatedRef.current = true;
    setSearchQueryState(q);
  }, []);

  const handlePriceChange = useCallback(
    (val: number) => {
      userMutatedRef.current = true;
      if (val >= priceConfig.maxPrice) {
        setSelectedMaxPrice(null);
      } else {
        setSelectedMaxPrice({ citySlug: city.slug, value: val });
      }
    },
    [city.slug, priceConfig.maxPrice]
  );

  const toggleAge = useCallback((v: string) => {
    userMutatedRef.current = true;
    setSelectedAges((p) => toggleInArray(p, v));
  }, []);
  const selectAllAges = useCallback(() => {
    userMutatedRef.current = true;
    setSelectedAges([...ages]);
  }, [ages]);
  const clearAges = useCallback(() => {
    userMutatedRef.current = true;
    setSelectedAges([]);
  }, []);
  const toggleTime = useCallback((v: string) => {
    userMutatedRef.current = true;
    setSelectedTimes((p) => toggleInArray(p, v));
  }, []);
  const selectAllTimes = useCallback(() => {
    userMutatedRef.current = true;
    setSelectedTimes([...timeOptionNames]);
  }, [timeOptionNames]);
  const clearTimes = useCallback(() => {
    userMutatedRef.current = true;
    setSelectedTimes([]);
  }, []);
  const toggleActivity = useCallback((v: string) => {
    userMutatedRef.current = true;
    setSelectedActivities((p) => toggleInArray(p, v));
  }, []);
  const selectAllActivities = useCallback(() => {
    userMutatedRef.current = true;
    setSelectedActivities([...activities]);
  }, [activities]);
  const clearActivities = useCallback(() => {
    userMutatedRef.current = true;
    setSelectedActivities([]);
  }, []);
  const toggleArea = useCallback((v: string) => {
    userMutatedRef.current = true;
    setSelectedAreas((p) => toggleInArray(p, v));
  }, []);
  const selectAllAreas = useCallback(() => {
    userMutatedRef.current = true;
    setSelectedAreas([...areas]);
  }, [areas]);
  const clearAreas = useCallback(() => {
    userMutatedRef.current = true;
    setSelectedAreas([]);
  }, []);
  const setEventType = useCallback((v: EventTypeFilter) => {
    userMutatedRef.current = true;
    setEventTypeState(v);
  }, []);

  const { currentList, dayCounts, allCount } = useMemo(
    () =>
      filterAndCountEvents(
        indexedEvents,
        activeDayIdx,
        maxPrice,
        priceConfig,
        effectiveAges,
        effectiveTimes,
        effectiveActivities,
        effectiveAreas,
        deferredSearchQuery,
        TIME_GROUPS,
        eventType
      ),
    [
      indexedEvents,
      activeDayIdx,
      maxPrice,
      priceConfig,
      effectiveAges,
      effectiveTimes,
      effectiveActivities,
      effectiveAreas,
      deferredSearchQuery,
      eventType,
    ]
  );

  const allEventGroups = useMemo(
    () => (isAllEventsTab ? groupEventsForDirectory(currentList) : []),
    [isAllEventsTab, currentList]
  );

  const untimedDayEvents = useMemo(
    () =>
      isAllEventsTab
        ? []
        : currentList.filter((ev) => !(ev.startTime || '').trim()),
    [isAllEventsTab, currentList]
  );

  const nextUpEventId = useMemo(() => {
    if (!mounted || activeDayIdx !== 0) return null;
    const now = new Date();
    const nowHour = now.getHours() + now.getMinutes() / 60;
    const nextEvent = currentList.find(
      (ev) => Boolean((ev.startTime || '').trim()) && ev.parsedHour >= nowHour
    );
    if (!nextEvent) return null;
    const idx = indexedEvents.indexOf(nextEvent);
    const sourceEvent = idx >= 0 ? allEvents[idx] : nextEvent;
    return eventKeyMap.get(sourceEvent) || getEventSlug(nextEvent);
  }, [mounted, activeDayIdx, allEvents, currentList, eventKeyMap, indexedEvents]);

  const handleToggleEvent = useCallback(
    (ev: Event, uniqueId: string) => {
      const baseSlug = getEventSlug(ev);
      if (openEventId === uniqueId || openEventId === baseSlug) {
        setOpenEventId(null);
        syncEventHash(null);
      } else {
        setOpenEventId(uniqueId);
        syncEventHash(baseSlug);
      }
    },
    [openEventId, syncEventHash]
  );

  const handleSelectDay = useCallback(
    (idx: number) => {
      userMutatedRef.current = true;
      setActiveDayIdx(idx);
      setOpenEventId(null);
      syncEventHash(null);
    },
    [syncEventHash]
  );

  const hasActiveFilters =
    searchQuery.trim().length > 0 ||
    maxPrice < priceConfig.maxPrice ||
    effectiveAges.length > 0 ||
    effectiveTimes.length > 0 ||
    effectiveActivities.length > 0 ||
    effectiveAreas.length > 0 ||
    eventType !== 'all';

  const clearAllFilters = useCallback(() => {
    userMutatedRef.current = true;
    setSearchQueryState('');
    setSelectedMaxPrice(null);
    setSelectedAges([]);
    setSelectedTimes([]);
    setSelectedActivities([]);
    setSelectedAreas([]);
    setEventTypeState('all');
  }, []);

  const t = ui(lang);
  const dayNames = dayNamesLong(lang);
  const monthNames = monthNamesShort(lang);
  const dayHeading = isAllEventsTab
    ? t.allEventsHeading
    : activeDayIdx === 0
    ? t.today
    : activeDayIdx === 1
    ? t.tomorrow
    : dayNames[activeDate.getDay()];

  const daySubheading = isAllEventsTab
    ? t.allEventsSubheading(city.name)
    : lang === 'es'
    ? `${dayNames[activeDate.getDay()]}, ${activeDate.getDate()} de ${
        monthNames[activeDate.getMonth()]
      }`
    : `${dayNames[activeDate.getDay()]}, ${activeDate.getDate()} ${
        monthNames[activeDate.getMonth()]
      }`;

  return {
    activeDayIdx,
    activeDate,
    isAllEventsTab,
    dayHeading,
    daySubheading,
    rollingWeek,
    eventKeyMap,
    indexedEvents,
    priceConfig,
    maxPrice,
    searchQuery,
    setSearchQuery,
    handlePriceChange,
    ages,
    selectedAges,
    toggleAge,
    selectAllAges,
    clearAges,
    selectedTimes,
    toggleTime,
    selectAllTimes,
    clearTimes,
    activities,
    selectedActivities,
    toggleActivity,
    selectAllActivities,
    clearActivities,
    areas,
    selectedAreas,
    toggleArea,
    selectAllAreas,
    clearAreas,
    hasActiveFilters,
    clearAllFilters,
    showOneTimeFilter,
    eventType,
    setEventType,
    eventTypeCounts,
    currentList,
    dayCounts,
    allCount,
    allEventGroups,
    untimedDayEvents,
    openEventId,
    nextUpEventId,
    handleToggleEvent,
    handleSelectDay,
  };
}