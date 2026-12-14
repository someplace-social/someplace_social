'use client';
import { useMemo, useRef, type Ref } from 'react';
import Link from 'next/link';
import type { CityPriceConfig } from '../../lib/cities';
import { type Lang, ui } from '../../lib/i18n';
import {
  formatPriceReadout,
  formatPriceValue,
  translateUpTo,
} from '../price-utils';
import { ChevronDownIcon, TagIcon } from './EventIcons';
import { useDropdownPosition } from './useDropdownPosition';
import dropdownStyles from './FilterDropdown.module.css';
import styles from './PriceFilterDropdown.module.css';

interface PriceFilterDropdownProps {
  lang?: Lang;
  priceConfig: CityPriceConfig;
  maxPrice: number;
  onPriceChange: (val: number) => void;
  isOpen: boolean;
  onToggleOpen: () => void;
  onCloseMenu?: () => void;
  freeLandingHref?: string | null;
  shouldNavigateOnFreeClick?: boolean;
  containerRef?: Ref<HTMLDivElement>;
  isMobile?: boolean;
}

export default function PriceFilterDropdown({
  lang = 'en',
  priceConfig,
  maxPrice,
  onPriceChange,
  isOpen,
  onToggleOpen,
  onCloseMenu,
  freeLandingHref = null,
  shouldNavigateOnFreeClick = false,
  containerRef,
  isMobile = false,
}: PriceFilterDropdownProps) {
  const t = ui(lang);
  const menuRef = useRef<HTMLDivElement>(null);
  useDropdownPosition(isOpen, menuRef);

  const hasPaidEvents = priceConfig.maxPrice > 0;
  const isFreeActive = maxPrice === 0;
  const showUnderChip =
    priceConfig.underValue > 0 && priceConfig.underValue < priceConfig.maxPrice;
  const isUnderActive = showUnderChip && maxPrice === priceConfig.underValue;
  const isFiltered = hasPaidEvents && maxPrice < priceConfig.maxPrice;

  const priceValue = useMemo(() => {
    if (!hasPaidEvents || maxPrice >= priceConfig.maxPrice) return t.filterAll;
    if (maxPrice === 0) return t.freeWord;
    if (showUnderChip && maxPrice === priceConfig.underValue) {
      return translateUpTo(priceConfig.underLabel, lang);
    }
    return `${lang === 'es' ? 'Hasta' : 'Up to'} ${formatPriceValue(maxPrice, priceConfig, lang)}`;
  }, [hasPaidEvents, maxPrice, priceConfig, showUnderChip, lang, t]);

  const readoutText = useMemo(
    () => formatPriceReadout(maxPrice, priceConfig, lang),
    [maxPrice, priceConfig, lang]
  );

  const readoutColor = isFreeActive ? 'var(--free)' : 'var(--ink)';
  const trackFill = isFreeActive ? 'var(--free)' : 'var(--ink)';
  const trackPercent = hasPaidEvents
    ? (maxPrice / priceConfig.maxPrice) * 100
    : 100;
  const sliderStep =
    maxPrice % priceConfig.step === 0 ? priceConfig.step : 1;

  return (
    <div className={dropdownStyles.multiSelectWrapper} ref={containerRef}>
      <button
        type="button"
        className={`${dropdownStyles.multiSelectTrigger} ${
          isFiltered ? dropdownStyles.multiSelectTriggerActive : ''
        }`}
        aria-expanded={isOpen}
        onClick={onToggleOpen}
      >
        <span className={dropdownStyles.filterTriggerLeft}>
          <span className={dropdownStyles.filterTriggerIcon}>
            <TagIcon size={16} strokeWidth={2.2} />
          </span>
          <span className={dropdownStyles.filterTriggerText}>
            <span className={dropdownStyles.filterCategory}>{t.priceCategory}</span>
            <span className={dropdownStyles.filterValue}>{priceValue}</span>
          </span>
        </span>
        <ChevronDownIcon
          className={dropdownStyles.filterChevron}
          size={14}
          strokeWidth={2.4}
          style={isOpen ? { transform: 'rotate(180deg)' } : undefined}
        />
      </button>
      {isOpen && (
        <div
          ref={menuRef}
          className={`${styles.priceMenu} ${isMobile ? styles.mobilePriceMenu : ''}`}
          data-filter-menu="true"
        >
          <div className={styles.priceHeaderRow}>
            <span className={styles.priceHeaderTitle}>{t.priceCategory}</span>
            <span
              className={styles.priceHeaderReadout}
              style={{ color: readoutColor }}
            >
              {readoutText}
            </span>
          </div>
          {hasPaidEvents ? (
            <>
              <div
                className={styles.priceChipsRow}
                role="group"
                aria-label={t.priceQuickFilters}
              >
                {freeLandingHref ? (
                  <Link
                    href={freeLandingHref}
                    className={`${styles.priceChip} ${
                      isFreeActive ? styles.priceChipFreeActive : ''
                    }`}
                    aria-current={isFreeActive ? 'page' : undefined}
                    onClick={(e) => {
                      if (
                        e.metaKey ||
                        e.ctrlKey ||
                        e.shiftKey ||
                        e.altKey ||
                        e.button !== 0
                      ) {
                        return;
                      }
                      if (!shouldNavigateOnFreeClick || isFreeActive) {
                        e.preventDefault();
                        onPriceChange(isFreeActive ? priceConfig.maxPrice : 0);
                      } else {
                        onCloseMenu?.();
                      }
                    }}
                  >
                    <TagIcon size={15} strokeWidth={2} />
                    {t.freeOrDonation}
                  </Link>
                ) : (
                  <button
                    type="button"
                    className={`${styles.priceChip} ${
                      isFreeActive ? styles.priceChipFreeActive : ''
                    }`}
                    onClick={() =>
                      onPriceChange(isFreeActive ? priceConfig.maxPrice : 0)
                    }
                    aria-pressed={isFreeActive}
                  >
                    <TagIcon size={15} strokeWidth={2} />
                    {t.freeOrDonation}
                  </button>
                )}
                {showUnderChip && (
                  <button
                    type="button"
                    className={`${styles.priceChip} ${
                      isUnderActive ? styles.priceChipUnderActive : ''
                    }`}
                    onClick={() =>
                      onPriceChange(
                        isUnderActive ? priceConfig.maxPrice : priceConfig.underValue
                      )
                    }
                    aria-pressed={isUnderActive}
                  >
                    {translateUpTo(priceConfig.underLabel, lang)}
                  </button>
                )}
              </div>
              <div className={styles.sliderSection}>
                <input
                  type="range"
                  min={0}
                  max={priceConfig.maxPrice}
                  step={sliderStep}
                  value={maxPrice}
                  onChange={(e) => onPriceChange(Number(e.target.value))}
                  className={styles.rangeSlider}
                  aria-label={t.maxPriceLabel}
                  style={{
                    background: `linear-gradient(to right, ${trackFill} 0%, ${trackFill} ${trackPercent}%, var(--slider-track) ${trackPercent}%, var(--slider-track) 100%)`,
                  }}
                />
                <div className={styles.sliderLabelsRow} aria-hidden="true">
                  <span>{t.freeWord}</span>
                  {priceConfig.maxPrice >= 2 && <span>{priceConfig.midLabel}</span>}
                  <span>{formatPriceValue(priceConfig.maxPrice, priceConfig)}</span>
                </div>
              </div>
            </>
          ) : (
            <p className={styles.priceEmptyNote}>
              {t.allFreeNote}
            </p>
          )}
        </div>
      )}
    </div>
  );
}