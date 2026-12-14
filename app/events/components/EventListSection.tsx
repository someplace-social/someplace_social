'use client';
import Link from 'next/link';
import type { CityConfig } from '../../lib/cities';
import {
  type Lang,
  translateGroupLabel,
  translateTimeGroup,
  ui,
} from '../../lib/i18n';
import type { Event } from '../../lib/google-sheets';
import type { IndexedEvent } from '../event-filter';
import type { DirectoryGroup } from '../event-helpers';
import { getEventSlug } from '../slug-utils';
import styles from '../EventsView.module.css';
import EventCard from './EventCard';

interface EventListSectionProps {
  city: CityConfig;
  lang?: Lang;
  allEvents: Event[];
  indexedEvents: IndexedEvent[];
  currentList: IndexedEvent[];
  isAllEventsTab: boolean;
  allEventGroups: DirectoryGroup[];
  untimedDayEvents: IndexedEvent[];
  timeGroups: { name: string; predicate: (h: number) => boolean }[];
  activeDate: Date;
  openEventId: string | null;
  nextUpEventId: string | null;
  hasActiveFilters: boolean;
  eventKeyMap: Map<Event, string>;
  onToggleEvent: (ev: Event, uniqueId: string) => void;
  onOpenEdit: (ev: Event) => void;
}

export default function EventListSection({
  city,
  lang = 'en',
  allEvents,
  indexedEvents,
  currentList,
  isAllEventsTab,
  allEventGroups,
  untimedDayEvents,
  timeGroups,
  activeDate,
  openEventId,
  nextUpEventId,
  hasActiveFilters,
  eventKeyMap,
  onToggleEvent,
  onOpenEdit,
}: EventListSectionProps) {
  const t = ui(lang);
  const resolveSourceAndKey = (ev: Event) => {
    const idx = indexedEvents.indexOf(ev as IndexedEvent);
    const sourceEvent =
      idx >= 0
        ? allEvents[idx]
        : allEvents.find((item) => item.id === ev.id && item.title === ev.title) ?? ev;
    const baseKey = eventKeyMap.get(sourceEvent) || getEventSlug(ev);
    return { sourceEvent, baseKey };
  };

  if (currentList.length === 0) {
    return (
      <section className={styles.contentCol}>
        <div className={styles.emptyState}>
          <b className={styles.emptyStateTitle}>
            {t.nothingListed}
            {hasActiveFilters ? t.nothingWithFilters : ''}
          </b>
          {hasActiveFilters ? (
            t.tryClearing
          ) : (
            <>
              {t.knowEvent(city.name)}{' '}
              <Link
                href={`/${city.slug}/contact?tab=submit`}
                className={styles.emptyStateLink}
              >
                {t.submitEvent}
              </Link>
              .
            </>
          )}
        </div>
      </section>
    );
  }

  return (
    <section className={styles.contentCol}>
      {isAllEventsTab ? (
        allEventGroups.map((group) => {
          if (group.events.length === 0) return null;
          return (
            <div key={group.key}>
              <div className={styles.timeGroupHeader}>
                {translateGroupLabel(group.label, lang)} ({group.events.length})
                <div className={styles.timeGroupLine} />
              </div>
              {group.events.map((ev) => {
                const { sourceEvent, baseKey } = resolveSourceAndKey(ev);
                const uniqueId = `${group.key}-${baseKey}`;
                return (
                  <EventCard
                    key={uniqueId}
                    domId={`event-card-${uniqueId}`}
                    event={sourceEvent}
                    isOpen={openEventId === uniqueId || openEventId === baseKey}
                    isNextUp={false}
                    city={city}
                    lang={lang}
                    selectedDate={null}
                    onToggle={() => onToggleEvent(sourceEvent, uniqueId)}
                    onOpenEdit={onOpenEdit}
                  />
                );
              })}
            </div>
          );
        })
      ) : (
        <>
          {timeGroups.map((group) => {
            const groupEvents = currentList.filter(
              (ev) => Boolean((ev.startTime || '').trim()) && group.predicate(ev.parsedHour)
            );
            if (groupEvents.length === 0) return null;
            return (
              <div key={group.name}>
                <div className={styles.timeGroupHeader}>
                  {translateTimeGroup(group.name, lang)}
                  <div className={styles.timeGroupLine} />
                </div>
                {groupEvents.map((ev) => {
                  const { sourceEvent, baseKey } = resolveSourceAndKey(ev);
                  return (
                    <EventCard
                      key={baseKey}
                      domId={`event-card-${baseKey}`}
                      event={sourceEvent}
                      isOpen={openEventId === baseKey}
                      isNextUp={baseKey === nextUpEventId}
                      city={city}
                      lang={lang}
                      selectedDate={activeDate}
                      onToggle={() => onToggleEvent(sourceEvent, baseKey)}
                      onOpenEdit={onOpenEdit}
                    />
                  );
                })}
              </div>
            );
          })}
          {untimedDayEvents.length > 0 && (
            <div key="time-varies">
              <div className={styles.timeGroupHeader}>
                {t.timeVaries}
                <div className={styles.timeGroupLine} />
              </div>
              {untimedDayEvents.map((ev) => {
                const { sourceEvent, baseKey } = resolveSourceAndKey(ev);
                return (
                  <EventCard
                    key={baseKey}
                    domId={`event-card-${baseKey}`}
                    event={sourceEvent}
                    isOpen={openEventId === baseKey}
                    isNextUp={false}
                    city={city}
                    lang={lang}
                    selectedDate={activeDate}
                    onToggle={() => onToggleEvent(sourceEvent, baseKey)}
                    onOpenEdit={onOpenEdit}
                  />
                );
              })}
            </div>
          )}
        </>
      )}
    </section>
  );
}