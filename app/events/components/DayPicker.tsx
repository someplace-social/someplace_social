'use client';
import { memo } from 'react';
import {
  type Lang,
  dayNamesShort,
  localizeHref,
  ui,
} from '../../lib/i18n';
import styles from './DayPicker.module.css';

interface DayPickerProps {
  rollingWeek: Date[];
  activeDayIdx: number;
  onSelectDay: (idx: number) => void;
  dayCounts?: number[];
  allEventsCount?: number;
  citySlug?: string;
  lang?: Lang;
}

function DayPicker({
  rollingWeek,
  activeDayIdx,
  onSelectDay,
  dayCounts,
  allEventsCount,
  citySlug,
  lang = 'en',
}: DayPickerProps) {
  const t = ui(lang);
  const dayShortNames = dayNamesShort(lang);
  const formatEventCount = (count: number): string =>
    `${count} ${count === 1 ? t.eventWordSingular : t.eventWordPlural}`;
  const allEventsIdx = rollingWeek.length;
  const getCount = (idx: number) =>
    idx === allEventsIdx
      ? allEventsCount ?? dayCounts?.[allEventsIdx] ?? 0
      : dayCounts?.[idx] ?? 0;

  const isAllEventsSelected = activeDayIdx === allEventsIdx;
  const allCount = getCount(allEventsIdx);
  const allEventsHref = citySlug
    ? `${localizeHref(`/${citySlug}/events`, lang)}?tab=all`
    : '?tab=all';

  return (
    <>
      <div className={styles.dayListVertical} role="group" aria-label={t.dayListLabel}>
        {rollingWeek.map((day, idx) => {
          const label =
            idx === 0
              ? t.today
              : `${dayShortNames[day.getDay()]} ${day.getDate()}`;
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
          <span>{t.allEvents}</span>
          <span className={styles.dayCountText}>{formatEventCount(allCount)}</span>
        </a>
      </div>

      <div className={styles.mobileDaysGrid} role="group" aria-label={t.pickDayLabel}>
        {rollingWeek.map((day, idx) => {
          const dayShort = idx === 0 ? t.today : dayShortNames[day.getDay()];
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
          <span className={styles.mobileDayLabel}>{t.all}</span>
          <span className={`${styles.mobileDayNum} ${styles.mobileDayNumAll}`}>
            {t.mobileAllLine2}
          </span>
          <span className={styles.mobileDayCount}>{allCount}</span>
        </a>
      </div>
    </>
  );
}

export default memo(DayPicker);
