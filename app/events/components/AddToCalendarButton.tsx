'use client';
import { useMemo, useCallback } from 'react';
import type { CityConfig } from '../../lib/cities';
import { type Lang, ui } from '../../lib/i18n';
import type { Event } from '../../lib/google-sheets';
import {
  buildGoogleCalendarUrl,
  resolveCalendarOccurrence,
} from '../calendar-helpers';
import {
  buildIcsContent,
  downloadIcsFile,
  getIcsFilename,
} from '../ics-helpers';
import ActionPopover, { PopoverCopyRow } from './ActionPopover';
import { CalendarIcon, CalendarPlusIcon, DownloadIcon } from './EventIcons';
import styles from './ActionPopover.module.css';

interface AddToCalendarButtonProps {
  lang?: Lang;
  event: Event;
  city: CityConfig;
  selectedDate?: Date | null;
  btnClassName: string;
  btnActiveClassName: string;
  btnDisabledClassName: string;
  wrapperClassName?: string;
}

export default function AddToCalendarButton({
  lang = 'en',
  event,
  city,
  selectedDate,
  btnClassName,
  btnActiveClassName,
  btnDisabledClassName,
  wrapperClassName,
}: AddToCalendarButtonProps) {
  const t = ui(lang);
  const details = useMemo(
    () => resolveCalendarOccurrence(event, city, selectedDate),
    [event, city, selectedDate]
  );

  const googleCalendarUrl = useMemo(
    () => (details ? buildGoogleCalendarUrl(details) : ''),
    [details]
  );

  const handleDownloadIcs = useCallback(
    (close: () => void) => {
      if (!details) return;
      const content = buildIcsContent(details);
      const filename = getIcsFilename(details);
      downloadIcsFile(filename, content);
      close();
    },
    [details]
  );

  if (!details) {
    return (
      <button
        type="button"
        disabled
        className={`${btnClassName} ${btnDisabledClassName} ${wrapperClassName || ''}`}
        title={t.noUpcomingDate}
      >
        <CalendarPlusIcon />
        {t.addToCalendar}
      </button>
    );
  }

  return (
    <ActionPopover
      lang={lang}
      triggerLabel={t.addToCalendar}
      triggerIcon={<CalendarPlusIcon />}
      btnClassName={btnClassName}
      btnActiveClassName={btnActiveClassName}
      wrapperClassName={wrapperClassName}
      dialogLabel={t.addEventToCalendar}
      headerLabel={t.addToCalendar}
      align="right"
    >
      {(close) => (
        <>
          <PopoverCopyRow
            text={details.copySummary}
            copyLabel={t.copyEventSummary}
            lang={lang}
            wrap
          />
          <div className={styles.popoverDivider} />
          <div className={styles.popoverActions}>
            <a
              href={googleCalendarUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={styles.popoverActionLink}
              onClick={close}
            >
              <CalendarIcon />
              Google Calendar
            </a>
            <button
              type="button"
              className={styles.popoverActionLink}
              onClick={() => handleDownloadIcs(close)}
            >
              <DownloadIcon />
              Apple / Outlook (.ics)
            </button>
          </div>
        </>
      )}
    </ActionPopover>
  );
}