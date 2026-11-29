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
import {
  type CityConfig,
  getCityPriceConfig,
  getCityTimeZone,
} from '../lib/cities';
import type { Event } from '../lib/google-sheets';
import { getCityToday } from './day-utils';
import { filterAndCountEvents, indexEvents } from './event-filter';
import { groupEventsForDirectory } from './event-helpers';
import { getEffectivePriceConfig } from './price-utils';
import { getEventSlug, resolveEventBySlug } from './slug-utils';

const emptySubscribe = () => () => {};
const DAY_NAMES_LONG = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];
const MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];
export const TIME_GROUPS = [
  { name: 'Morning', predicate: (h: number) => h < 12 },
  { name: 'Afternoon', predicate: (h: number) => h >= 12 && h < 17 },
  { name: 'Evening', predicate: (h: number) => h >= 17 && h < 20 },
  { name: 'Night', predicate: (h: number) => h >= 20 },
];
const ALL_EVENTS_IDX = 7;

function toggleInArray(prev: string[], value: string): string[] {
  return prev.includes(value)
    ? prev.filter((item) => item !== value)
    : [...prev, value];
}

export function useCityEventsState(
  city: CityConfig,
  allEvents: Event[],
  initialTab?: string
) {
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const basePriceConfig = useMemo(() => getCityPriceConfig(city), [city]);
  const timeZone = useMemo(() => getCityTimeZone(city), [city]);
  const [activeDayIdx, setActiveDayIdx] = useState(() =>
    initialTab === 'all' ? ALL_EVENTS_IDX : 0
  );
  const [searchQuery, setSearchQuery] = useState('');
  const deferredSearchQuery = useDeferredValue(searchQuery);
  const [selectedMaxPrice, setSelectedMaxPrice] = useState<{
    citySlug: string;
    value: number;
  } | null>(null);
  const [selectedAges, setSelectedAges] = useState<string[]>([]);
  const [selectedTimes, setSelectedTimes] = useState<string[]>([]);
  const [selectedActivities, setSelectedActivities] = useState<string[]>([]);
  const [selectedAreas, setSelectedAreas] = useState<string[]>([]);
  const [openEventId, setOpenEventId] = useState<string | null>(null);
  const pendingScrollIdRef = useRef<string | null>(null);
  const handledInitialHashRef = useRef<string | null>(null);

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

  const handlePriceChange = useCallback(
    (val: number) => setSelectedMaxPrice({ citySlug: city.slug, value: val }),
    [city.slug]
  );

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
    const checkTabParam = () => {
      const params = new URLSearchParams(window.location.search);
      if (params.get('tab') === 'all') setActiveDayIdx(ALL_EVENTS_IDX);
    };
    checkTabParam();
    window.addEventListener('popstate', checkTabParam);
    return () => window.removeEventListener('popstate', checkTabParam);
  }, []);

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

  const toggleAge = useCallback((v: string) => setSelectedAges((p) => toggleInArray(p, v)), []);
  const toggleTime = useCallback((v: string) => setSelectedTimes((p) => toggleInArray(p, v)), []);
  const toggleActivity = useCallback(
    (v: string) => setSelectedActivities((p) => toggleInArray(p, v)),
    []
  );
  const toggleArea = useCallback((v: string) => setSelectedAreas((p) => toggleInArray(p, v)), []);

  const { currentList, dayCounts, allCount } = useMemo(
    () =>
      filterAndCountEvents(
        indexedEvents,
        activeDayIdx,
        maxPrice,
        priceConfig,
        selectedAges,
        selectedTimes,
        selectedActivities,
        selectedAreas,
        deferredSearchQuery,
        TIME_GROUPS
      ),
    [
      indexedEvents,
      activeDayIdx,
      maxPrice,
      priceConfig,
      selectedAges,
      selectedTimes,
      selectedActivities,
      selectedAreas,
      deferredSearchQuery,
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
      setActiveDayIdx(idx);
      setOpenEventId(null);
      syncEventHash(null);
      if (typeof window !== 'undefined') {
        const url = new URL(window.location.href);
        if (idx === ALL_EVENTS_IDX) url.searchParams.set('tab', 'all');
        else url.searchParams.delete('tab');
        window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
      }
    },
    [syncEventHash]
  );

  const hasActiveFilters =
    searchQuery.trim().length > 0 ||
    maxPrice < priceConfig.maxPrice ||
    selectedAges.length > 0 ||
    selectedTimes.length > 0 ||
    selectedActivities.length > 0 ||
    selectedAreas.length > 0;

  const clearAllFilters = useCallback(() => {
    setSearchQuery('');
    setSelectedMaxPrice(null);
    setSelectedAges([]);
    setSelectedTimes([]);
    setSelectedActivities([]);
    setSelectedAreas([]);
  }, []);

  const dayHeading = isAllEventsTab
    ? 'All Events'
    : activeDayIdx === 0
    ? 'Today'
    : activeDayIdx === 1
    ? 'Tomorrow'
    : DAY_NAMES_LONG[activeDate.getDay()];

  const daySubheading = isAllEventsTab
    ? `All ${city.name} events & activities`
    : `${DAY_NAMES_LONG[activeDate.getDay()]}, ${activeDate.getDate()} ${
        MONTH_NAMES[activeDate.getMonth()]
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
    clearAges: useCallback(() => setSelectedAges([]), []),
    selectedTimes,
    toggleTime,
    clearTimes: useCallback(() => setSelectedTimes([]), []),
    activities,
    selectedActivities,
    toggleActivity,
    clearActivities: useCallback(() => setSelectedActivities([]), []),
    areas,
    selectedAreas,
    toggleArea,
    clearAreas: useCallback(() => setSelectedAreas([]), []),
    hasActiveFilters,
    clearAllFilters,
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