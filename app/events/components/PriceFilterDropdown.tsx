'use client';
import { useMemo, useRef, type Ref } from 'react';
import { CityPriceConfig } from '../../lib/cities';
import { formatPriceValue, formatPriceReadout } from '../utils';
import { ChevronDownIcon, TagIcon } from './EventIcons';
import { useDropdownPosition } from './useDropdownPosition';
import styles from './FilterControls.module.css';

interface PriceFilterDropdownProps {
  priceConfig: CityPriceConfig;
  maxPrice: number;
  onPriceChange: (val: number) => void;
  isOpen: boolean;
  onToggleOpen: () => void;
  containerRef?: Ref<HTMLDivElement>;
  isMobile?: boolean;
}

export default function PriceFilterDropdown({
  priceConfig,
  maxPrice,
  onPriceChange,
  isOpen,
  onToggleOpen,
  containerRef,
  isMobile = false,
}: PriceFilterDropdownProps) {
  const menuRef = useRef<HTMLDivElement>(null);
  useDropdownPosition(isOpen, menuRef);

  const hasPaidEvents = priceConfig.maxPrice > 0;
  const isFreeActive = maxPrice === 0;
  const showUnderChip =
    priceConfig.underValue > 0 && priceConfig.underValue < priceConfig.maxPrice;
  const isUnderActive = showUnderChip && maxPrice === priceConfig.underValue;
  const isFiltered = hasPaidEvents && maxPrice < priceConfig.maxPrice;

  const priceValue = useMemo(() => {
    if (!hasPaidEvents || maxPrice >= priceConfig.maxPrice) return 'All';
    if (maxPrice === 0) return 'Free';
    if (showUnderChip && maxPrice === priceConfig.underValue) {
      return priceConfig.underLabel;
    }
    return `Up to ${formatPriceValue(maxPrice, priceConfig)}`;
  }, [hasPaidEvents, maxPrice, priceConfig, showUnderChip]);

  const readoutText = useMemo(() => {
    return formatPriceReadout(maxPrice, priceConfig);
  }, [maxPrice, priceConfig]);

  const readoutColor = isFreeActive ? 'var(--free)' : 'var(--ink)';
  const trackFill = isFreeActive ? 'var(--free)' : 'var(--ink)';
  const trackPercent = hasPaidEvents
    ? (maxPrice / priceConfig.maxPrice) * 100
    : 100;

  const handleToggleFree = () => {
    onPriceChange(isFreeActive ? priceConfig.maxPrice : 0);
  };

  const handleToggleUnder = () => {
    onPriceChange(isUnderActive ? priceConfig.maxPrice : priceConfig.underValue);
  };

  return (
    <div className={styles.multiSelectWrapper} ref={containerRef}>
      <button
        type="button"
        className={`${styles.multiSelectTrigger} ${
          isFiltered ? styles.multiSelectTriggerActive : ''
        }`}
        aria-expanded={isOpen}
        onClick={onToggleOpen}
      >
        <span className={styles.filterTriggerLeft}>
          <span className={styles.filterTriggerIcon}>
            <TagIcon size={16} strokeWidth={2.2} />
          </span>
          <span className={styles.filterTriggerText}>
            <span className={styles.filterCategory}>Price</span>
            <span className={styles.filterValue}>{priceValue}</span>
          </span>
        </span>
        <ChevronDownIcon
          className={styles.filterChevron}
          size={14}
          strokeWidth={2.4}
          style={isOpen ? { transform: 'rotate(180deg)' } : undefined}
        />
      </button>
      {isOpen && (
        <div
          ref={menuRef}
          className={`${styles.priceMenu} ${isMobile ? styles.mobilePriceMenu : ''}`}
        >
          <div className={styles.priceHeaderRow}>
            <span className={styles.priceHeaderTitle}>Price</span>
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
                aria-label="Price quick filters"
              >
                <button
                  type="button"
                  className={`${styles.priceChip} ${
                    isFreeActive ? styles.priceChipFreeActive : ''
                  }`}
                  onClick={handleToggleFree}
                  aria-pressed={isFreeActive}
                >
                  <TagIcon size={15} strokeWidth={2} />
                  Free / donation
                </button>
                {showUnderChip && (
                  <button
                    type="button"
                    className={`${styles.priceChip} ${
                      isUnderActive ? styles.priceChipUnderActive : ''
                    }`}
                    onClick={handleToggleUnder}
                    aria-pressed={isUnderActive}
                  >
                    {priceConfig.underLabel}
                  </button>
                )}
              </div>
              <div className={styles.sliderSection}>
                <input
                  type="range"
                  min={0}
                  max={priceConfig.maxPrice}
                  step={priceConfig.step}
                  value={maxPrice}
                  onChange={(e) => onPriceChange(Number(e.target.value))}
                  className={styles.rangeSlider}
                  aria-label="Maximum price"
                  style={{
                    background: `linear-gradient(to right, ${trackFill} 0%, ${trackFill} ${trackPercent}%, var(--slider-track) ${trackPercent}%, var(--slider-track) 100%)`,
                  }}
                />
                <div className={styles.sliderLabelsRow} aria-hidden="true">
                  <span>Free</span>
                  {priceConfig.maxPrice >= 2 && <span>{priceConfig.midLabel}</span>}
                  <span>Any</span>
                </div>
              </div>
            </>
          ) : (
            <p className={styles.priceEmptyNote}>
              All listed events are free or by donation.
            </p>
          )}
        </div>
      )}
    </div>
  );
}