'use client';
import { memo, useId, useRef } from 'react';
import type { CityConfig } from '../../lib/cities';
import { type Lang, localizeHref, ui } from '../../lib/i18n';
import type { Event } from '../../lib/google-sheets';
import { getEventDisplayDetails } from '../event-helpers';
import { getEventPath } from '../slug-utils';
import { formatTimeRange } from '../time-utils';
import EventActions from './EventActions';
import HeartButton from './HeartButton';
import EventFacts from './EventFacts';
import { ChevronDownIcon, PinIcon } from './EventIcons';
import EventMeta from './EventMeta';
import InlineExternalLink from './InlineExternalLink';
import styles from './EventCard.module.css';

const DRAG_THRESHOLD_PX = 5;

interface EventCardProps {
  event: Event;
  isOpen: boolean;
  isNextUp: boolean;
  city: CityConfig;
  lang?: Lang;
  selectedDate?: Date | null;
  domId?: string;
  onToggle: () => void;
  onOpenEdit: (ev: Event) => void;
}

function EventCard({
  event,
  isOpen,
  isNextUp,
  city,
  lang = 'en',
  selectedDate,
  domId,
  onToggle,
  onOpenEdit,
}: EventCardProps) {
  const t = ui(lang);
  const bodyId = useId();
  const headRef = useRef<HTMLDivElement>(null);
  const pointerStartRef = useRef<{ x: number; y: number } | null>(null);
  const didDragRef = useRef(false);
  const prevSelectionRef = useRef('');

  const handleHeadPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) {
      pointerStartRef.current = null;
      return;
    }
    pointerStartRef.current = { x: e.clientX, y: e.clientY };
    didDragRef.current = false;
    prevSelectionRef.current = window.getSelection()?.toString() ?? '';
  };

  const handleHeadPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!pointerStartRef.current || didDragRef.current) return;
    const dx = e.clientX - pointerStartRef.current.x;
    const dy = e.clientY - pointerStartRef.current.y;
    if (Math.hypot(dx, dy) > DRAG_THRESHOLD_PX) {
      didDragRef.current = true;
    }
  };

  const handleHeadPointerCancel = () => {
    pointerStartRef.current = null;
    didDragRef.current = false;
  };

  const handleHeadClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    if (target?.closest('button, a')) return;

    const start = pointerStartRef.current;
    pointerStartRef.current = null;
    if (didDragRef.current) {
      didDragRef.current = false;
      return;
    }
    if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > DRAG_THRESHOLD_PX) {
      return;
    }
    if (e.detail >= 2) return;

    const selection = window.getSelection();
    const selectedText = selection?.toString() ?? '';
    if (
      selectedText.trim().length > 0 &&
      selectedText !== prevSelectionRef.current &&
      headRef.current &&
      selection
    ) {
      const { anchorNode, focusNode } = selection;
      if (
        (anchorNode && headRef.current.contains(anchorNode)) ||
        (focusNode && headRef.current.contains(focusNode))
      ) {
        return;
      }
    }
    onToggle();
  };

  const { start, end } = formatTimeRange(event.startTime, event.endTime);
  const {
    displayVenue,
    venueUrl,
    showDistinctAddress,
    organizerName,
    organizerUrl,
    showOrganizer,
    recurrenceText,
    oneTimeDateLabel,
    preRegistrationText,
    registrationUrl,
    needsSignupIcon,
    mapsHref,
    moreDetailsUrl,
  } = getEventDisplayDetails(event, city.name, lang);
  const eventPageHref = localizeHref(getEventPath(city.slug, event), lang);
  const descriptionText = (event.about || event.notes || '').trim();

  return (
    <article
      id={domId}
      className={`${styles.card} ${isOpen ? styles.open : ''}`}
    >
      <div
        ref={headRef}
        className={styles.head}
        onPointerDown={handleHeadPointerDown}
        onPointerMove={handleHeadPointerMove}
        onPointerCancel={handleHeadPointerCancel}
        onClick={handleHeadClick}
      >
        <div className={styles.time}>
          <b>{start || '—'}</b>
          {end && <span>{t.timeTo} {end}</span>}
        </div>
        <div className={styles.main}>
          {isNextUp && <span className={styles.next}>{t.nextUp}</span>}
          <h3 className={styles.title}>{event.title}</h3>
          {oneTimeDateLabel && (
            <span className={styles.oneTimeDate}>
              {lang === 'es' ? 'Una sola vez' : 'One-time'} · {oneTimeDateLabel}
            </span>
          )}
          {displayVenue && (
            <div className={styles.venue}>
              <PinIcon className={`${styles.icon} ${styles.venueIcon}`} />
              <div className={styles.venueText}>
                <InlineExternalLink href={venueUrl}>
                  {displayVenue}
                </InlineExternalLink>
                {showDistinctAddress && (
                  <span className={styles.venueLocation}>
                    , {event.location}
                  </span>
                )}
              </div>
            </div>
          )}
          {showOrganizer && (
            <div
              className={`${styles.host} ${!displayVenue ? styles.hostFlush : ''}`}
            >
              {t.hostedBy}{' '}
              <InlineExternalLink
                href={organizerUrl}
                className={organizerUrl ? styles.hostLink : undefined}
              >
                {organizerName}
              </InlineExternalLink>
            </div>
          )}
          <EventMeta
            price={event.price}
            area={event.area}
            age={event.age}
            activities={event.activities}
            lang={lang}
            className={styles.meta}
          />
        </div>
        <HeartButton
          citySlug={city.slug}
          eventId={event.id}
          eventTitle={event.title}
          lang={lang}
        />
        <button
          type="button"
          className={styles.chev}
          aria-expanded={isOpen}
          aria-controls={bodyId}
          aria-label={
            isOpen
              ? t.collapseDetails(event.title)
              : t.expandDetails(event.title)
          }
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            onToggle();
          }}
        >
          <ChevronDownIcon className={styles.icon} />
        </button>
      </div>
      <div
        id={bodyId}
        className={`${styles.body} ${!isOpen ? styles.bodyHidden : ''}`}
        aria-hidden={!isOpen}
      >
        {(descriptionText || moreDetailsUrl) && (
          <p className={styles.desc}>
            {descriptionText}
            {descriptionText && moreDetailsUrl ? ' ' : ''}
            {moreDetailsUrl && (
              <InlineExternalLink
                href={moreDetailsUrl}
                className={styles.moreDetailsLink}
              >
                {t.moreDetails}
              </InlineExternalLink>
            )}
          </p>
        )}
        <EventFacts
          recurrenceText={recurrenceText}
          preRegistrationText={preRegistrationText}
          registrationUrl={registrationUrl}
          needsSignupIcon={needsSignupIcon}
          className={styles.facts}
        />
        <EventActions
          event={event}
          city={city}
          lang={lang}
          selectedDate={selectedDate}
          mapsHref={mapsHref}
          eventPageHref={eventPageHref}
          onOpenEdit={() => onOpenEdit(event)}
        />
      </div>
    </article>
  );
}

export default memo(EventCard);