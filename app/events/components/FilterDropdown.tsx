'use client';
import { useRef, type Ref } from 'react';
import Link from 'next/link';
import { CheckIcon, ChevronDownIcon } from './EventIcons';
import { useDropdownPosition } from './useDropdownPosition';
import styles from './FilterDropdown.module.css';

interface FilterDropdownProps {
  icon: React.ReactNode;
  category: string;
  value: string;
  title: string;
  options: string[];
  selected: string[];
  isOpen: boolean;
  onToggleOpen: () => void;
  onToggleOption: (option: string) => void;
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
  options,
  selected,
  isOpen,
  onToggleOpen,
  onToggleOption,
  onClear,
  onCloseMenu,
  getOptionHref,
  shouldNavigateOnSingleSelect = false,
  containerRef,
}: FilterDropdownProps) {
  const menuRef = useRef<HTMLDivElement>(null);
  useDropdownPosition(isOpen, menuRef, 250);

  return (
    <div className={styles.multiSelectWrapper} ref={containerRef}>
      <button
        type="button"
        className={`${styles.multiSelectTrigger} ${
          selected.length > 0 ? styles.multiSelectTriggerActive : ''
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
        <div ref={menuRef} className={styles.multiSelectMenu}>
          <div className={styles.multiSelectMenuHeader}>
            <span>{title}</span>
            {selected.length > 0 && (
              <button
                type="button"
                className={styles.multiSelectClearLink}
                onClick={onClear}
              >
                Clear
              </button>
            )}
          </div>
          {options.map((opt) => {
            const isChecked = selected.some(
              (s) => s.toLowerCase() === opt.toLowerCase()
            );
            const optionHref = getOptionHref ? getOptionHref(opt) : null;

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
                  <span
                    className={`${styles.customCheckbox} ${
                      isChecked ? styles.customCheckboxChecked : ''
                    }`}
                  >
                    {isChecked && <CheckIcon size={12} strokeWidth={3} />}
                  </span>
                  <span>{opt}</span>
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
                <span
                  className={`${styles.customCheckbox} ${
                    isChecked ? styles.customCheckboxChecked : ''
                  }`}
                >
                  {isChecked && <CheckIcon size={12} strokeWidth={3} />}
                </span>
                <span>{opt}</span>
              </label>
            );
          })}
        </div>
      )}
    </div>
  );
}