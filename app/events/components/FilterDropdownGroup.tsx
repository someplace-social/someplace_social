'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { CityPriceConfig } from '../../lib/cities';
import {
  getSingleFilterLandingHref,
  type FilterLandingPageSummary,
} from '../filter-url-utils';
import { PinIcon, UsersIcon } from './EventIcons';
import FilterDropdown from './FilterDropdown';
import PriceFilterDropdown from './PriceFilterDropdown';

type MenuKey = 'age' | 'activity' | 'time' | 'area' | 'price';

export interface FilterDropdownGroupProps {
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
  onClearAges: () => void;
  timeSections: string[];
  selectedTimes: string[];
  onToggleTime: (timeName: string) => void;
  onClearTimes: () => void;
  activities: string[];
  selectedActivities: string[];
  onToggleActivity: (act: string) => void;
  onClearActivities: () => void;
  areas: string[];
  selectedAreas: string[];
  onToggleArea: (ar: string) => void;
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

function formatSelectionValue(selected: string[]): string {
  if (selected.length === 0) return 'All';
  if (selected.length === 1) return selected[0];
  return `${selected.length} selected`;
}

export default function FilterDropdownGroup({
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
  onClearAges,
  timeSections,
  selectedTimes,
  onToggleTime,
  onClearTimes,
  activities,
  selectedActivities,
  onToggleActivity,
  onClearActivities,
  areas,
  selectedAreas,
  onToggleArea,
  onClearAreas,
}: FilterDropdownGroupProps) {
  const [openMenu, setOpenMenu] = useState<MenuKey | null>(null);
  const activeRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!openMenu) return;
    function handleClickOutside(e: MouseEvent) {
      if (activeRef.current && !activeRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [openMenu]);

  const toggleMenu = (key: MenuKey) => {
    setOpenMenu((prev) => (prev === key ? null : key));
  };

  const closeMenu = useCallback(() => setOpenMenu(null), []);
  const shouldNavigateOnSingleSelect = isAllEventsTab && !hasActiveFilters;

  const getAgeHref = useCallback(
    (opt: string) =>
      getSingleFilterLandingHref(citySlug, landingPages, 'age', opt),
    [citySlug, landingPages]
  );
  const getActivityHref = useCallback(
    (opt: string) =>
      getSingleFilterLandingHref(citySlug, landingPages, 'activity', opt),
    [citySlug, landingPages]
  );
  const getTimeHref = useCallback(
    (opt: string) =>
      getSingleFilterLandingHref(citySlug, landingPages, 'time', opt),
    [citySlug, landingPages]
  );
  const getAreaHref = useCallback(
    (opt: string) =>
      getSingleFilterLandingHref(citySlug, landingPages, 'area', opt),
    [citySlug, landingPages]
  );
  const freeLandingHref = getSingleFilterLandingHref(
    citySlug,
    landingPages,
    'price',
    'free'
  );

  return (
    <>
      <FilterDropdown
        icon={<UsersIcon size={16} strokeWidth={2.2} />}
        category="Age"
        value={formatSelectionValue(selectedAges)}
        title={isMobile ? 'Ages' : 'Select ages'}
        options={ages}
        selected={selectedAges}
        isOpen={openMenu === 'age'}
        onToggleOpen={() => toggleMenu('age')}
        onToggleOption={onToggleAge}
        onClear={onClearAges}
        onCloseMenu={closeMenu}
        getOptionHref={getAgeHref}
        shouldNavigateOnSingleSelect={shouldNavigateOnSingleSelect}
        containerRef={openMenu === 'age' ? activeRef : undefined}
      />
      <FilterDropdown
        icon={activityIcon}
        category="Activity"
        value={formatSelectionValue(selectedActivities)}
        title={isMobile ? 'Activities' : 'Select activities'}
        options={activities}
        selected={selectedActivities}
        isOpen={openMenu === 'activity'}
        onToggleOpen={() => toggleMenu('activity')}
        onToggleOption={onToggleActivity}
        onClear={onClearActivities}
        onCloseMenu={closeMenu}
        getOptionHref={getActivityHref}
        shouldNavigateOnSingleSelect={shouldNavigateOnSingleSelect}
        containerRef={openMenu === 'activity' ? activeRef : undefined}
      />
      <FilterDropdown
        icon={timeIcon}
        category="Time"
        value={formatSelectionValue(selectedTimes)}
        title="Time of day"
        options={timeSections}
        selected={selectedTimes}
        isOpen={openMenu === 'time'}
        onToggleOpen={() => toggleMenu('time')}
        onToggleOption={onToggleTime}
        onClear={onClearTimes}
        onCloseMenu={closeMenu}
        getOptionHref={getTimeHref}
        shouldNavigateOnSingleSelect={shouldNavigateOnSingleSelect}
        containerRef={openMenu === 'time' ? activeRef : undefined}
      />
      <FilterDropdown
        icon={<PinIcon strokeWidth={2.2} />}
        category="Area"
        value={formatSelectionValue(selectedAreas)}
        title={isMobile ? 'Areas' : 'Select areas'}
        options={areas}
        selected={selectedAreas}
        isOpen={openMenu === 'area'}
        onToggleOpen={() => toggleMenu('area')}
        onToggleOption={onToggleArea}
        onClear={onClearAreas}
        onCloseMenu={closeMenu}
        getOptionHref={getAreaHref}
        shouldNavigateOnSingleSelect={shouldNavigateOnSingleSelect}
        containerRef={openMenu === 'area' ? activeRef : undefined}
      />
      <PriceFilterDropdown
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