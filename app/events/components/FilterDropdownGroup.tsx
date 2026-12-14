'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { CityPriceConfig } from '../../lib/cities';
import {
  type Lang,
  localizeHref,
  translateActivity,
  translateAge,
  translateTimeGroup,
  translateTimeRange,
  ui,
  type UiStrings,
} from '../../lib/i18n';
import {
  getSingleFilterLandingHref,
  type FilterLandingPageSummary,
} from '../filter-url-utils';
import { PinIcon, UsersIcon } from './EventIcons';
import FilterDropdown from './FilterDropdown';
import PriceFilterDropdown from './PriceFilterDropdown';

type MenuKey = 'age' | 'activity' | 'time' | 'area' | 'price';

export interface FilterDropdownGroupProps {
  lang?: Lang;
  isMobile: boolean;
  citySlug?: string;
  landingPages?: FilterLandingPageSummary[];
  hasActiveFilters?: boolean;
  isAllEventsTab?: boolean;
  priceConfig: CityPriceConfig;
  maxPrice: number;
  onPriceChange: (val: number) => void;
  ages: string[];
  selectedAges: string[];
  onToggleAge: (ageVal: string) => void;
  onSelectAllAges: () => void;
  onClearAges: () => void;
  timeSections: string[];
  timeSubLabels?: Record<string, string>;
  selectedTimes: string[];
  onToggleTime: (timeName: string) => void;
  onSelectAllTimes: () => void;
  onClearTimes: () => void;
  activities: string[];
  selectedActivities: string[];
  onToggleActivity: (act: string) => void;
  onSelectAllActivities: () => void;
  onClearActivities: () => void;
  areas: string[];
  selectedAreas: string[];
  onToggleArea: (ar: string) => void;
  onSelectAllAreas: () => void;
  onClearAreas: () => void;
}

const activityIcon = (
  <svg
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.4"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M4 6h16M7 12h10M10 18h4" />
  </svg>
);

const timeIcon = (
  <svg
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <circle cx="12" cy="12" r="9" />
    <polyline points="12 7 12 12 15 14" />
  </svg>
);

function formatSelectionValue(
  selected: string[],
  totalOptions: number,
  t: UiStrings,
  formatLabel: (value: string) => string
): string {
  if (
    selected.length === 0 ||
    (totalOptions > 1 && selected.length >= totalOptions)
  ) {
    return t.filterAll;
  }
  if (selected.length === 1) return formatLabel(selected[0]);
  return t.selectedCount(selected.length);
}

export default function FilterDropdownGroup({
  lang = 'en',
  isMobile,
  citySlug = '',
  landingPages = [],
  hasActiveFilters = false,
  isAllEventsTab = false,
  priceConfig,
  maxPrice,
  onPriceChange,
  ages,
  selectedAges,
  onToggleAge,
  onSelectAllAges,
  onClearAges,
  timeSections,
  timeSubLabels,
  selectedTimes,
  onToggleTime,
  onSelectAllTimes,
  onClearTimes,
  activities,
  selectedActivities,
  onToggleActivity,
  onSelectAllActivities,
  onClearActivities,
  areas,
  selectedAreas,
  onToggleArea,
  onSelectAllAreas,
  onClearAreas,
}: FilterDropdownGroupProps) {
  const t = ui(lang);
  const localize = useCallback(
    (href: string | null) => (href ? localizeHref(href, lang) : null),
    [lang]
  );
  const [openMenu, setOpenMenu] = useState<MenuKey | null>(null);
  const activeRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!openMenu) return;
    function handlePointerDown(e: PointerEvent) {
      if (activeRef.current && !activeRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    }
    function handleScroll(e: Event) {
      const openMenuEl = activeRef.current?.querySelector('[data-filter-menu]');
      if (
        openMenuEl &&
        e.target instanceof Node &&
        openMenuEl.contains(e.target)
      ) {
        return;
      }
      setOpenMenu(null);
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setOpenMenu(null);
      }
    }
    document.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('scroll', handleScroll, {
      passive: true,
      capture: true,
    });
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('scroll', handleScroll, { capture: true });
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [openMenu]);

  const toggleMenu = (key: MenuKey) => {
    setOpenMenu((prev) => (prev === key ? null : key));
  };

  const closeMenu = useCallback(() => setOpenMenu(null), []);
  const shouldNavigateOnSingleSelect = isAllEventsTab && !hasActiveFilters;

  const getAgeHref = useCallback(
    (opt: string) =>
      localize(getSingleFilterLandingHref(citySlug, landingPages, 'age', opt)),
    [citySlug, landingPages, localize]
  );
  const getActivityHref = useCallback(
    (opt: string) =>
      localize(
        getSingleFilterLandingHref(citySlug, landingPages, 'activity', opt)
      ),
    [citySlug, landingPages, localize]
  );
  const getTimeHref = useCallback(
    (opt: string) =>
      localize(getSingleFilterLandingHref(citySlug, landingPages, 'time', opt)),
    [citySlug, landingPages, localize]
  );
  const getAreaHref = useCallback(
    (opt: string) =>
      localize(getSingleFilterLandingHref(citySlug, landingPages, 'area', opt)),
    [citySlug, landingPages, localize]
  );
  const freeLandingHref = localize(
    getSingleFilterLandingHref(citySlug, landingPages, 'price', 'free')
  );

  return (
    <>
      <FilterDropdown
        lang={lang}
        formatOptionLabel={(opt) => translateAge(opt, lang)}
        icon={<UsersIcon size={16} strokeWidth={2.2} />}
        category={t.categoryAge}
        value={formatSelectionValue(selectedAges, ages.length, t, (v) =>
          translateAge(v, lang)
        )}
        title={isMobile ? t.ages : t.selectAges}
        options={ages}
        selected={selectedAges}
        isOpen={openMenu === 'age'}
        onToggleOpen={() => toggleMenu('age')}
        onToggleOption={onToggleAge}
        onSelectAll={onSelectAllAges}
        onClear={onClearAges}
        onCloseMenu={closeMenu}
        getOptionHref={getAgeHref}
        shouldNavigateOnSingleSelect={shouldNavigateOnSingleSelect}
        containerRef={openMenu === 'age' ? activeRef : undefined}
      />
      <FilterDropdown
        lang={lang}
        formatOptionLabel={(opt) => translateActivity(opt, lang)}
        icon={activityIcon}
        category={t.categoryActivity}
        value={formatSelectionValue(selectedActivities, activities.length, t, (v) =>
          translateActivity(v, lang)
        )}
        title={isMobile ? t.activities : t.selectActivities}
        options={activities}
        selected={selectedActivities}
        isOpen={openMenu === 'activity'}
        onToggleOpen={() => toggleMenu('activity')}
        onToggleOption={onToggleActivity}
        onSelectAll={onSelectAllActivities}
        onClear={onClearActivities}
        onCloseMenu={closeMenu}
        getOptionHref={getActivityHref}
        shouldNavigateOnSingleSelect={shouldNavigateOnSingleSelect}
        containerRef={openMenu === 'activity' ? activeRef : undefined}
      />
      <FilterDropdown
        lang={lang}
        formatOptionLabel={(opt) => translateTimeGroup(opt, lang)}
        formatSubLabel={(opt, sub) => translateTimeRange(opt, sub, lang)}
        icon={timeIcon}
        category={t.categoryTime}
        value={formatSelectionValue(selectedTimes, timeSections.length, t, (v) =>
          translateTimeGroup(v, lang)
        )}
        title={t.timeOfDay}
        options={timeSections}
        optionSubLabels={timeSubLabels}
        selected={selectedTimes}
        isOpen={openMenu === 'time'}
        onToggleOpen={() => toggleMenu('time')}
        onToggleOption={onToggleTime}
        onSelectAll={onSelectAllTimes}
        onClear={onClearTimes}
        onCloseMenu={closeMenu}
        getOptionHref={getTimeHref}
        shouldNavigateOnSingleSelect={shouldNavigateOnSingleSelect}
        containerRef={openMenu === 'time' ? activeRef : undefined}
      />
      <FilterDropdown
        lang={lang}
        icon={<PinIcon strokeWidth={2.2} />}
        category={t.categoryArea}
        value={formatSelectionValue(selectedAreas, areas.length, t, (v) => v)}
        title={isMobile ? t.areas : t.selectAreas}
        options={areas}
        selected={selectedAreas}
        isOpen={openMenu === 'area'}
        onToggleOpen={() => toggleMenu('area')}
        onToggleOption={onToggleArea}
        onSelectAll={onSelectAllAreas}
        onClear={onClearAreas}
        onCloseMenu={closeMenu}
        getOptionHref={getAreaHref}
        shouldNavigateOnSingleSelect={shouldNavigateOnSingleSelect}
        containerRef={openMenu === 'area' ? activeRef : undefined}
      />
      <PriceFilterDropdown
        lang={lang}
        priceConfig={priceConfig}
        maxPrice={maxPrice}
        onPriceChange={onPriceChange}
        isOpen={openMenu === 'price'}
        onToggleOpen={() => toggleMenu('price')}
        onCloseMenu={closeMenu}
        freeLandingHref={freeLandingHref}
        shouldNavigateOnFreeClick={shouldNavigateOnSingleSelect}
        containerRef={openMenu === 'price' ? activeRef : undefined}
        isMobile={isMobile}
      />
    </>
  );
}