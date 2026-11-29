'use client';
import { memo } from 'react';
import styles from './DayPicker.module.css';

const DAY_NAMES_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function formatEventCount(count: number): string {
  return `${count} ${count === 1 ? 'event' : 'events'}`;
}

interface DayPickerProps {
  rollingWeek: Date[];
  activeDayIdx: number;
  onSelectDay: (idx: number) => void;
  dayCounts?: number[];
  allEventsCount?: number;
  citySlug?: string;
}

function DayPicker({
  rollingWeek,
  activeDayIdx,
  onSelectDay,
  dayCounts,
  allEventsCount,
  citySlug,
}: DayPickerProps) {
  const allEventsIdx = rollingWeek.length;
  const getCount = (idx: number) =>
    idx === allEventsIdx
      ? allEventsCount ?? dayCounts?.[allEventsIdx] ?? 0
      : dayCounts?.[idx] ?? 0;

  const isAllEventsSelected = activeDayIdx === allEventsIdx;
  const allCount = getCount(allEventsIdx);
  const allEventsHref = citySlug ? `/${citySlug}/events?tab=all` : '?tab=all';

  return (
    <>
      <div className={styles.dayListVertical} role="group" aria-label="Day list">
        {rollingWeek.map((day, idx) => {
          const label =
            idx === 0
              ? 'Today'
              : `${DAY_NAMES_SHORT[day.getDay()]} ${day.getDate()}`;
          const isSelected = idx === activeDayIdx;
          return (
            <button
              key={idx}
              type="button"
              className={`${styles.dayBtnVertical} ${
                isSelected ? styles.dayBtnVerticalActive : ''
              }`}
              aria-pressed={isSelected}
              onClick={() => onSelectDay(idx)}
            >
              <span>{label}</span>
              <span className={styles.dayCountText}>
                {formatEventCount(getCount(idx))}
              </span>
            </button>
          );
        })}
        <a
          href={allEventsHref}
          className={`${styles.dayBtnVertical} ${
            isAllEventsSelected ? styles.dayBtnVerticalActive : ''
          }`}
          aria-current={isAllEventsSelected ? 'page' : undefined}
          onClick={(e) => {
            e.preventDefault();
            onSelectDay(allEventsIdx);
          }}
        >
          <span>All Events</span>
          <span className={styles.dayCountText}>{formatEventCount(allCount)}</span>
        </a>
      </div>

      <div className={styles.mobileDaysGrid} role="group" aria-label="Pick day">
        {rollingWeek.map((day, idx) => {
          const dayShort = idx === 0 ? 'Today' : DAY_NAMES_SHORT[day.getDay()];
          const isSelected = idx === activeDayIdx;
          return (
            <button
              key={idx}
              type="button"
              className={`${styles.mobileDayBtn} ${
                isSelected ? styles.mobileDayBtnActive : ''
              }`}
              aria-pressed={isSelected}
              onClick={() => onSelectDay(idx)}
            >
              <span className={styles.mobileDayLabel}>{dayShort}</span>
              <span className={styles.mobileDayNum}>{day.getDate()}</span>
              <span className={styles.mobileDayCount}>{getCount(idx)}</span>
            </button>
          );
        })}
        <a
          href={allEventsHref}
          className={`${styles.mobileDayBtn} ${
            isAllEventsSelected ? styles.mobileDayBtnActive : ''
          }`}
          aria-current={isAllEventsSelected ? 'page' : undefined}
          onClick={(e) => {
            e.preventDefault();
            onSelectDay(allEventsIdx);
          }}
        >
          <span className={styles.mobileDayLabel}>All</span>
          <span className={`${styles.mobileDayNum} ${styles.mobileDayNumAll}`}>
            Events
          </span>
          <span className={styles.mobileDayCount}>{allCount}</span>
        </a>
      </div>
    </>
  );
}

export default memo(DayPicker);