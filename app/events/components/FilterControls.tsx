'use client';
import { memo, useMemo, useState } from 'react';
import type { CityPriceConfig } from '../../lib/cities';
import { type Lang, ui } from '../../lib/i18n';
import { getEffectiveSelectedValues, type EventTypeFilter } from '../event-filter';
import type { FilterLandingPageSummary } from '../filter-url-utils';
import { ChevronDownIcon, CloseIcon, RotateCcwIcon } from './EventIcons';
import FilterDropdownGroup from './FilterDropdownGroup';
import styles from './FilterControls.module.css';

interface FilterControlsProps {
  lang?: Lang;
  citySlug?: string;
  landingPages?: FilterLandingPageSummary[];
  isAllEventsTab?: boolean;
  searchQuery: string;
  onSearchChange: (query: string) => void;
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
  hasActiveFilters: boolean;
  onClearAllFilters: () => void;
  showOneTimeFilter?: boolean;
  eventType?: EventTypeFilter;
  onEventTypeChange?: (val: EventTypeFilter) => void;
  eventTypeCounts?: { all: number; recurring: number; oneTime: number };
}

const filterSliderIcon = (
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
    <line x1="4" y1="21" x2="4" y2="14" />
    <line x1="4" y1="10" x2="4" y2="3" />
    <line x1="12" y1="21" x2="12" y2="12" />
    <line x1="12" y1="8" x2="12" y2="3" />
    <line x1="20" y1="21" x2="20" y2="16" />
    <line x1="20" y1="12" x2="20" y2="3" />
    <line x1="1" y1="14" x2="7" y2="14" />
    <line x1="9" y1="8" x2="15" y2="8" />
    <line x1="17" y1="16" x2="23" y2="16" />
  </svg>
);

function FilterControls({
  lang = 'en',
  searchQuery,
  onSearchChange,
  hasActiveFilters,
  onClearAllFilters,
  showOneTimeFilter = false,
  eventType = 'all',
  onEventTypeChange,
  eventTypeCounts,
  ...dropdownProps
}: FilterControlsProps) {
  const t = ui(lang);
  const [mobileAccordionOpen, setMobileAccordionOpen] = useState(true);

  const {
    maxPrice,
    priceConfig,
    ages,
    selectedAges,
    timeSections,
    selectedTimes,
    activities,
    selectedActivities,
    areas,
    selectedAreas,
  } = dropdownProps;

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (searchQuery.trim().length > 0) count++;
    if (maxPrice < priceConfig.maxPrice) count++;
    if (eventType !== 'all') count++;
    return (
      count +
      getEffectiveSelectedValues(selectedAges, ages).length +
      getEffectiveSelectedValues(selectedTimes, timeSections).length +
      getEffectiveSelectedValues(selectedActivities, activities).length +
      getEffectiveSelectedValues(selectedAreas, areas).length
    );
  }, [
    searchQuery,
    maxPrice,
    priceConfig.maxPrice,
    selectedAges,
    ages,
    selectedTimes,
    timeSections,
    selectedActivities,
    activities,
    selectedAreas,
    areas,
    eventType,
  ]);

  const eventTypeOptions: { value: EventTypeFilter; label: string; count?: number }[] = [
    { value: 'all', label: t.eventTypeAll, count: eventTypeCounts?.all },
    { value: 'recurring', label: t.eventTypeRecurring, count: eventTypeCounts?.recurring },
    { value: 'one-time', label: t.eventTypeOneTime, count: eventTypeCounts?.oneTime },
  ];
  const eventTypeFilter = showOneTimeFilter ? (
    <div
      className={styles.eventTypeSegmented}
      role="group"
      aria-label={t.eventTypeLabel}
    >
      {eventTypeOptions.map((opt) => (
        <button
          key={opt.value}
          type="button"
          className={`${styles.eventTypeBtn} ${
            eventType === opt.value ? styles.eventTypeBtnActive : ''
          }`}
          aria-pressed={eventType === opt.value}
          onClick={() => onEventTypeChange?.(opt.value)}
        >
          <span>{opt.label}</span>
          {typeof opt.count === 'number' && (
            <span className={styles.eventTypeCount}>{opt.count}</span>
          )}
        </button>
      ))}
    </div>
  ) : null;

  const searchBox = (
    <div className={styles.searchWrapper}>
      <svg
        className={styles.searchIcon}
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
        <circle cx="11" cy="11" r="8" />
        <path d="M21 21l-4.35-4.35" />
      </svg>
      <input
        type="text"
        value={searchQuery}
        onChange={(e) => onSearchChange(e.target.value)}
        placeholder={t.searchPlaceholder}
        className={styles.searchInput}
        aria-label={t.searchLabel}
        autoComplete="off"
        spellCheck={false}
      />
      {searchQuery && (
        <button
          type="button"
          className={styles.searchClearBtn}
          onClick={() => onSearchChange('')}
          aria-label={t.clearSearch}
        >
          <CloseIcon size={13} strokeWidth={2.5} />
        </button>
      )}
    </div>
  );

  return (
    <>
      <div className={styles.filterBlockDesktop}>
        <div className={styles.filterHeaderRow}>
          <span className={styles.filterTitle}>{t.filters}</span>
          {hasActiveFilters && (
            <button
              type="button"
              className={styles.clearFiltersLink}
              onClick={onClearAllFilters}
            >
              {t.resetAll}
            </button>
          )}
        </div>
        <div className={styles.filterListVertical}>
          {eventTypeFilter}
          {searchBox}
          <FilterDropdownGroup
            lang={lang}
            isMobile={false}
            hasActiveFilters={hasActiveFilters}
            {...dropdownProps}
          />
        </div>
      </div>

      <div className={styles.mobileAccordionWrapper}>
        <button
          type="button"
          className={`${styles.mobileAccordionTrigger} ${
            mobileAccordionOpen ? styles.mobileAccordionTriggerOpen : ''
          }`}
          onClick={() => setMobileAccordionOpen((prev) => !prev)}
          aria-expanded={mobileAccordionOpen}
          aria-controls="mobile-filters-content"
        >
          <div className={styles.mobileTriggerLeft}>
            <span className={styles.mobileTriggerIcon}>{filterSliderIcon}</span>
            <span className={styles.mobileTriggerText}>{t.filtersAndSearch}</span>
            {activeFilterCount > 0 && (
              <span className={styles.mobileActiveBadge}>{activeFilterCount}</span>
            )}
          </div>
          <div className={styles.mobileTriggerRight}>
            <span className={styles.mobileTriggerStatus}>
              {mobileAccordionOpen ? t.hide : activeFilterCount > 0 ? t.edit : t.show}
            </span>
            <ChevronDownIcon
              className={`${styles.mobileAccordionChevron} ${
                mobileAccordionOpen ? styles.mobileAccordionChevronOpen : ''
              }`}
              size={15}
              strokeWidth={2.4}
            />
          </div>
        </button>

        {mobileAccordionOpen && (
          <div id="mobile-filters-content" className={styles.mobileAccordionContent}>
            {eventTypeFilter}
            {searchBox}
            <div className={styles.mobileFiltersRow}>
              <FilterDropdownGroup
                lang={lang}
                isMobile
                hasActiveFilters={hasActiveFilters}
                {...dropdownProps}
              />
              <button
                type="button"
                className={`${styles.mobileResetBtn} ${
                  hasActiveFilters ? styles.mobileResetBtnActive : ''
                }`}
                onClick={onClearAllFilters}
                disabled={!hasActiveFilters}
                aria-label={
                  hasActiveFilters
                    ? t.resetAllCount(activeFilterCount)
                    : t.resetFilters
                }
              >
                <RotateCcwIcon size={15} strokeWidth={2.2} />
                <span>{t.reset}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </>
  );
}

export default memo(FilterControls);