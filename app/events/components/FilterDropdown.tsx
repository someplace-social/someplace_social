'use client';
import { useRef, type Ref } from 'react';
import Link from 'next/link';
import { type Lang, ui } from '../../lib/i18n';
import { CheckIcon, ChevronDownIcon } from './EventIcons';
import { useDropdownPosition } from './useDropdownPosition';
import styles from './FilterDropdown.module.css';

interface FilterDropdownProps {
  icon: React.ReactNode;
  category: string;
  value: string;
  title: string;
  lang?: Lang;
  formatOptionLabel?: (option: string) => string;
  formatSubLabel?: (option: string, subLabel: string) => string;
  options: string[];
  selected: string[];
  optionSubLabels?: Record<string, string>;
  isOpen: boolean;
  onToggleOpen: () => void;
  onToggleOption: (option: string) => void;
  onSelectAll: () => void;
  onClear: () => void;
  onCloseMenu?: () => void;
  getOptionHref?: (option: string) => string | null;
  shouldNavigateOnSingleSelect?: boolean;
  containerRef?: Ref<HTMLDivElement>;
}

export default function FilterDropdown({
  icon,
  category,
  value,
  title,
  lang = 'en',
  formatOptionLabel,
  formatSubLabel,
  options,
  selected,
  optionSubLabels,
  isOpen,
  onToggleOpen,
  onToggleOption,
  onSelectAll,
  onClear,
  onCloseMenu,
  getOptionHref,
  shouldNavigateOnSingleSelect = false,
  containerRef,
}: FilterDropdownProps) {
  const t = ui(lang);
  const menuRef = useRef<HTMLDivElement>(null);
  useDropdownPosition(isOpen, menuRef, 250);

  const selectedLower = new Set(selected.map((s) => s.trim().toLowerCase()));
  const allSelected =
    options.length > 0 &&
    options.every((opt) => selectedLower.has(opt.trim().toLowerCase()));
  const isFiltered =
    selected.length > 0 && !(options.length > 1 && allSelected);
  const showSelectAll = options.length > 1 && !allSelected;
  const showClear = selected.length > 0;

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
          <span className={styles.filterTriggerIcon}>{icon}</span>
          <span className={styles.filterTriggerText}>
            <span className={styles.filterCategory}>{category}</span>
            <span className={styles.filterValue}>{value}</span>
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
          className={styles.multiSelectMenu}
          data-filter-menu="true"
        >
          <div className={styles.multiSelectMenuHeader}>
            <span>{title}</span>
            {(showSelectAll || showClear) && (
              <div className={styles.multiSelectMenuActions}>
                {showSelectAll && (
                  <button
                    type="button"
                    className={styles.multiSelectActionLink}
                    onClick={onSelectAll}
                  >
                    {t.selectAll}
                  </button>
                )}
                {showClear && (
                  <button
                    type="button"
                    className={styles.multiSelectActionLink}
                    onClick={onClear}
                  >
                    {t.clear}
                  </button>
                )}
              </div>
            )}
          </div>
          {options.length === 0 ? (
            <p className={styles.emptyOptionsNote}>{t.noOptions}</p>
          ) : (
            options.map((opt) => {
              const isChecked = selectedLower.has(opt.trim().toLowerCase());
              const optionHref = getOptionHref ? getOptionHref(opt) : null;
              const subLabel = optionSubLabels?.[opt];

              const optionContent = (
                <>
                  <span
                    className={`${styles.customCheckbox} ${
                      isChecked ? styles.customCheckboxChecked : ''
                    }`}
                  >
                    {isChecked && <CheckIcon size={12} strokeWidth={3} />}
                  </span>
                  <span className={styles.optionLabelGroup}>
                    <span>{formatOptionLabel ? formatOptionLabel(opt) : opt}</span>
                    {subLabel && (
                      <span className={styles.optionSubLabel}>
                        {formatSubLabel ? formatSubLabel(opt, subLabel) : subLabel}
                      </span>
                    )}
                  </span>
                </>
              );

              if (optionHref) {
                return (
                  <Link
                    key={opt}
                    href={optionHref}
                    className={styles.multiSelectOption}
                    aria-current={isChecked ? 'true' : undefined}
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
                      if (!shouldNavigateOnSingleSelect || isChecked) {
                        e.preventDefault();
                        onToggleOption(opt);
                      } else {
                        onCloseMenu?.();
                      }
                    }}
                  >
                    {optionContent}
                  </Link>
                );
              }

              return (
                <label key={opt} className={styles.multiSelectOption}>
                  <input
                    type="checkbox"
                    checked={isChecked}
                    onChange={() => onToggleOption(opt)}
                    className={styles.hiddenCheckbox}
                  />
                  {optionContent}
                </label>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}