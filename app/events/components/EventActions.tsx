'use client';
import Link from 'next/link';
import type { CityConfig } from '../../lib/cities';
import { type Lang, ui } from '../../lib/i18n';
import type { Event } from '../../lib/google-sheets';
import AddToCalendarButton from './AddToCalendarButton';
import { LinkIcon, PenIcon, PinIcon } from './EventIcons';
import ProveItButton from './ProveItButton';
import ShareButton from './ShareButton';
import styles from './EventActions.module.css';

interface EventActionsProps {
  event: Event;
  city: CityConfig;
  lang?: Lang;
  selectedDate?: Date | null;
  mapsHref: string;
  eventPageHref?: string;
  onOpenEdit: () => void;
}

export default function EventActions({
  event,
  city,
  lang = 'en',
  selectedDate,
  mapsHref,
  eventPageHref,
  onOpenEdit,
}: EventActionsProps) {
  const t = ui(lang);
  return (
    <div className={styles.actions}>
      <div className={styles.buttonsGrid}>
        <ProveItButton
          lang={lang}
          url1={event.url1}
          url1Notes={event.url1Notes}
          url2={event.url2}
          url2Notes={event.url2Notes}
          contact={event.contact}
          contactPageHref={`/${city.slug}/contact`}
          btnClassName={`${styles.btn} ${styles.btnPrimary}`}
          btnActiveClassName={styles.btnActive}
          btnDisabledClassName={styles.btnDisabled}
        />
        <a
          href={mapsHref}
          target="_blank"
          rel="noopener noreferrer"
          className={styles.btn}
          title={t.openInMaps}
        >
          <PinIcon />
          {t.map}
        </a>
        <AddToCalendarButton
          lang={lang}
          event={event}
          city={city}
          selectedDate={selectedDate}
          btnClassName={styles.btn}
          btnActiveClassName={styles.btnActive}
          btnDisabledClassName={styles.btnDisabled}
        />
        <ShareButton
          event={event}
          citySlug={city.slug}
          lang={lang}
          btnClassName={styles.btn}
        />
      </div>
      <div className={styles.actionsFooter}>
        {eventPageHref && (
          <Link href={eventPageHref} className={styles.edit}>
            <LinkIcon />
            {t.eventPage}
          </Link>
        )}
        <button type="button" className={styles.edit} onClick={onOpenEdit}>
          <PenIcon />
          {t.suggestEdit}
        </button>
      </div>
    </div>
  );
}