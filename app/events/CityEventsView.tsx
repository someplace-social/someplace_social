'use client';
import { useState } from 'react';
import type { CityConfig } from '../lib/cities';
import type { Lang } from '../lib/i18n';
import type { Event } from '../lib/google-sheets';
import type { PageDescription } from '../lib/page-descriptions';
import Header from '../components/Header';
import Footer from '../components/Footer';
import AlertBanner from './components/AlertBanner';
import CityHeroCard from './components/CityHeroCard';
import DayPicker from './components/DayPicker';
import EventListSection from './components/EventListSection';
import FilterControls from './components/FilterControls';
import PopularLandingChips from './components/PopularLandingChips';
import SuggestEditModal from './components/SuggestEditModal';
import type { EventFilterState } from './filter-url-utils';
import {
  TIME_GROUPS,
  TIME_RANGE_LABELS,
  useCityEventsState,
} from './useCityEventsState';
import styles from './EventsView.module.css';

interface CityEventsViewProps {
  city: CityConfig;
  lang?: Lang;
  initialEvents?: Event[];
  lastUpdated?: string | null;
  initialTab?: string;
  initialFilters?: EventFilterState;
  landingPages?: PageDescription[];
  activeLandingPage?: PageDescription | null;
  mainPageCopy?: PageDescription | null;
}

export default function CityEventsView({
  city,
  lang = 'en',
  initialEvents = [],
  lastUpdated = null,
  initialTab,
  initialFilters,
  landingPages = [],
  activeLandingPage = null,
  mainPageCopy = null,
}: CityEventsViewProps) {
  const [editModalEvent, setEditModalEvent] = useState<Event | null>(null);
  const state = useCityEventsState(city, initialEvents, {
    initialTab,
    initialFilters,
    activeLandingPage,
    lang,
  });

  return (
    <div className={styles.pageContainer}>
      <Header city={city} lang={lang} />
      <AlertBanner banner={city.alertBanner} />
      <div className={styles.heroWrapper}>
        <CityHeroCard
          lang={lang}
          cityName={city.name}
          introTitle={
            activeLandingPage
              ? activeLandingPage.h1
              : mainPageCopy?.h1 || city.introTitle
          }
          introDescription={
            activeLandingPage
              ? activeLandingPage.intro
              : mainPageCopy?.intro || city.introDescription
          }
          eventCount={
            activeLandingPage ? state.allCount : initialEvents.length
          }
          lastUpdated={lastUpdated}
          isLandingPage={Boolean(activeLandingPage)}
        />
        <PopularLandingChips
          lang={lang}
          citySlug={city.slug}
          cityName={city.name}
          landingPages={landingPages}
          activeSlug={activeLandingPage?.slug ?? null}
        />
      </div>
      <main className={styles.mainContent}>
        <div className={styles.mainLayout}>
          <aside className={styles.aside}>
            <h2 className={styles.asideTitle}>{state.dayHeading}</h2>
            <p className={styles.asideSubtitle}>{state.daySubheading}</p>
            <DayPicker
              lang={lang}
              rollingWeek={state.rollingWeek}
              activeDayIdx={state.activeDayIdx}
              onSelectDay={state.handleSelectDay}
              dayCounts={state.dayCounts}
              allEventsCount={state.allCount}
              citySlug={city.slug}
            />
            <FilterControls
              lang={lang}
              citySlug={city.slug}
              landingPages={landingPages}
              isAllEventsTab={state.isAllEventsTab}
              searchQuery={state.searchQuery}
              onSearchChange={state.setSearchQuery}
              priceConfig={state.priceConfig}
              maxPrice={state.maxPrice}
              onPriceChange={state.handlePriceChange}
              ages={state.ages}
              selectedAges={state.selectedAges}
              onToggleAge={state.toggleAge}
              onSelectAllAges={state.selectAllAges}
              onClearAges={state.clearAges}
              timeSections={TIME_GROUPS.map((g) => g.name)}
              timeSubLabels={TIME_RANGE_LABELS}
              selectedTimes={state.selectedTimes}
              onToggleTime={state.toggleTime}
              onSelectAllTimes={state.selectAllTimes}
              onClearTimes={state.clearTimes}
              activities={state.activities}
              selectedActivities={state.selectedActivities}
              onToggleActivity={state.toggleActivity}
              onSelectAllActivities={state.selectAllActivities}
              onClearActivities={state.clearActivities}
              areas={state.areas}
              selectedAreas={state.selectedAreas}
              onToggleArea={state.toggleArea}
              onSelectAllAreas={state.selectAllAreas}
              onClearAreas={state.clearAreas}
              hasActiveFilters={state.hasActiveFilters}
              onClearAllFilters={state.clearAllFilters}
              showOneTimeFilter={state.showOneTimeFilter}
              eventType={state.eventType}
              onEventTypeChange={state.setEventType}
              eventTypeCounts={state.eventTypeCounts}
            />
          </aside>
          <EventListSection
            city={city}
            lang={lang}
            allEvents={initialEvents}
            indexedEvents={state.indexedEvents}
            currentList={state.currentList}
            isAllEventsTab={state.isAllEventsTab}
            allEventGroups={state.allEventGroups}
            untimedDayEvents={state.untimedDayEvents}
            timeGroups={TIME_GROUPS}
            activeDate={state.activeDate}
            openEventId={state.openEventId}
            nextUpEventId={state.nextUpEventId}
            hasActiveFilters={state.hasActiveFilters}
            eventKeyMap={state.eventKeyMap}
            onToggleEvent={state.handleToggleEvent}
            onOpenEdit={setEditModalEvent}
          />
        </div>
      </main>
      <Footer city={city} lang={lang} />
      {editModalEvent && (
        <SuggestEditModal
          event={editModalEvent}
          cityName={city.name}
          onClose={() => setEditModalEvent(null)}
        />
      )}
    </div>
  );
}