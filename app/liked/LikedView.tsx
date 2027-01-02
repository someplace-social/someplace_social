'use client';
import { useMemo, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import type { CityConfig } from '../lib/cities';
import { type Lang, dayNamesLong, monthNamesShort, ui } from '../lib/i18n';
import type { Event } from '../lib/google-sheets';
import { baseEventId, isLiked, useLikes } from '../lib/likes';
import Header from '../components/Header';
import Footer from '../components/Footer';
import DayPicker from '../events/components/DayPicker';
import EventCard from '../events/components/EventCard';
import SuggestEditModal from '../events/components/SuggestEditModal';
import { indexEvents } from '../events/event-filter';
import styles from '../events/EventsView.module.css';
import likedStyles from './Liked.module.css';

export interface LikedCityData {
  city: CityConfig;
  events: Event[];
}

const emptySubscribe = () => () => {};
const ALL_IDX = 7;

export default function LikedView({
  cities,
  lang = 'en',
}: {
  cities: LikedCityData[];
  lang?: Lang;
}) {
  const t = ui(lang);
  const likes = useLikes();
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const [activeDayIdx, setActiveDayIdx] = useState(0);
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [editModal, setEditModal] = useState<{
    event: Event;
    cityName: string;
  } | null>(null);

  const rollingWeek = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(today);
      d.setDate(today.getDate() + i);
      return d;
    });
  }, []);

  // Liked events that still exist, across every city. Removed events
  // and past one-time events simply do not appear.
  const liked = useMemo(() => {
    if (!mounted) return [];
    const out: {
      city: CityConfig;
      event: Event;
      activeDays: boolean[];
      parsedHour: number;
    }[] = [];
    for (const { city, events } of cities) {
      const mine = events.filter((ev) => isLiked(likes, city.slug, ev.id));
      if (!mine.length) continue;
      const currency = city.priceConfig?.currencyCode ?? 'USD';
      for (const ev of indexEvents(mine, rollingWeek, currency)) {
        out.push({
          city,
          event: ev,
          activeDays: ev.activeDays,
          parsedHour: ev.parsedHour,
        });
      }
    }
    return out;
  }, [cities, likes, mounted, rollingWeek]);

  const distinctCount = useMemo(
    () =>
      new Set(liked.map((l) => `${l.city.slug}:${baseEventId(l.event.id)}`))
        .size,
    [liked]
  );

  const dayCounts = useMemo(
    () =>
      rollingWeek.map(
        (_, i) => liked.filter((l) => l.activeDays[i]).length
      ),
    [liked, rollingWeek]
  );

  const isAll = activeDayIdx === ALL_IDX;
  const list = useMemo(() => {
    const rows = isAll
      ? [...liked]
      : liked.filter((l) => l.activeDays[activeDayIdx]);
    rows.sort((a, b) => {
      if (isAll) {
        const byCity = a.city.name.localeCompare(b.city.name);
        if (byCity) return byCity;
        return a.event.title.localeCompare(b.event.title);
      }
      const aTimed = Boolean((a.event.startTime || '').trim());
      const bTimed = Boolean((b.event.startTime || '').trim());
      if (aTimed !== bTimed) return aTimed ? -1 : 1;
      return a.parsedHour - b.parsedHour;
    });
    return rows;
  }, [liked, activeDayIdx, isAll]);

  const dayNames = dayNamesLong(lang);
  const monthNames = monthNamesShort(lang);
  const activeDate = rollingWeek[Math.min(activeDayIdx, 6)];
  const dayHeading = isAll
    ? t.allEventsHeading
    : activeDayIdx === 0
    ? t.today
    : activeDayIdx === 1
    ? t.tomorrow
    : dayNames[activeDate.getDay()];
  const daySubheading =
    lang === 'es'
      ? `${dayNames[activeDate.getDay()]}, ${activeDate.getDate()} de ${
          monthNames[activeDate.getMonth()]
        }`
      : `${dayNames[activeDate.getDay()]}, ${activeDate.getDate()} ${
          monthNames[activeDate.getMonth()]
        }`;

  return (
    <div className={styles.pageContainer}>
      <Header lang={lang} />
      <div className={styles.heroWrapper}>
        <div className={likedStyles.hero}>
          <h1 className={likedStyles.heroTitle}>
            <span aria-hidden="true" className={likedStyles.heroHeart}>
              ♥
            </span>{' '}
            {t.likedHeading}
          </h1>
          <p className={likedStyles.heroText}>{t.likedSubheading}</p>
          <p className={likedStyles.heroNote}>{t.likedStorageNote}</p>
        </div>
      </div>
      <main className={styles.mainContent}>
        <div className={styles.mainLayout}>
          <aside className={styles.aside}>
            <h2 className={styles.asideTitle}>{dayHeading}</h2>
            <p className={styles.asideSubtitle}>{daySubheading}</p>
            <DayPicker
              lang={lang}
              rollingWeek={rollingWeek}
              activeDayIdx={activeDayIdx}
              onSelectDay={(idx) => {
                setActiveDayIdx(idx);
                setOpenKey(null);
              }}
              dayCounts={dayCounts}
              allEventsCount={distinctCount}
            />
          </aside>
          <div className={styles.contentCol}>
            {mounted && distinctCount === 0 ? (
              <div className={styles.emptyState}>
                <span className={styles.emptyStateTitle}>
                  {t.likedEmptyTitle}
                </span>
                {t.likedEmptyText}{' '}
                <Link href="/" className={styles.emptyStateLink}>
                  {t.navHome}
                </Link>
              </div>
            ) : mounted && list.length === 0 ? (
              <div className={styles.emptyState}>{t.likedEmptyDay}</div>
            ) : (
              list.map(({ city, event }) => {
                const key = `${city.slug}:${event.id}`;
                return (
                  <div key={key}>
                    <div className={likedStyles.cityLabel}>{city.name}</div>
                    <EventCard
                      event={event}
                      city={city}
                      lang={lang}
                      isOpen={openKey === key}
                      isNextUp={false}
                      selectedDate={isAll ? null : activeDate}
                      onToggle={() =>
                        setOpenKey(openKey === key ? null : key)
                      }
                      onOpenEdit={(ev) =>
                        setEditModal({ event: ev, cityName: city.name })
                      }
                    />
                  </div>
                );
              })
            )}
          </div>
        </div>
      </main>
      <Footer lang={lang} />
      {editModal && (
        <SuggestEditModal
          event={editModal.event}
          cityName={editModal.cityName}
          onClose={() => setEditModal(null)}
        />
      )}
    </div>
  );
}
