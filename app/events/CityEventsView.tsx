'use client';
import { useState } from 'react';
import type { CityConfig } from '../lib/cities';
import type { Event } from '../lib/google-sheets';
import Header from '../components/Header';
import Footer from '../components/Footer';
import AlertBanner from './components/AlertBanner';
import CityHeroCard from './components/CityHeroCard';
import DayPicker from './components/DayPicker';
import EventListSection from './components/EventListSection';
import FilterControls from './components/FilterControls';
import SuggestEditModal from './components/SuggestEditModal';
import { TIME_GROUPS, useCityEventsState } from './useCityEventsState';
import styles from './EventsView.module.css';

interface CityEventsViewProps {
  city: CityConfig;
  initialEvents?: Event[];
  lastUpdated?: string | null;
  initialTab?: string;
}

export default function CityEventsView({
  city,
  initialEvents = [],
  lastUpdated = null,
  initialTab,
}: CityEventsViewProps) {
  const [editModalEvent, setEditModalEvent] = useState<Event | null>(null);
  const state = useCityEventsState(city, initialEvents, initialTab);

  return (
    <div className={styles.pageContainer}>
      <Header city={city} />
      <AlertBanner banner={city.alertBanner} />
      <div className={styles.heroWrapper}>
        <CityHeroCard
          cityName={city.name}
          introTitle={city.introTitle}
          introDescription={city.introDescription}
          eventCount={initialEvents.length}
          lastUpdated={lastUpdated}
        />
      </div>
      <main className={styles.mainContent}>
        <div className={styles.mainLayout}>
          <aside className={styles.aside}>
            <h2 className={styles.asideTitle}>{state.dayHeading}</h2>
            <p className={styles.asideSubtitle}>{state.daySubheading}</p>
            <DayPicker
              rollingWeek={state.rollingWeek}
              activeDayIdx={state.activeDayIdx}
              onSelectDay={state.handleSelectDay}
              dayCounts={state.dayCounts}
              allEventsCount={state.allCount}
              citySlug={city.slug}
            />
            <FilterControls
              searchQuery={state.searchQuery}
              onSearchChange={state.setSearchQuery}
              priceConfig={state.priceConfig}
              maxPrice={state.maxPrice}
              onPriceChange={state.handlePriceChange}
              ages={state.ages}
              selectedAges={state.selectedAges}
              onToggleAge={state.toggleAge}
              onClearAges={state.clearAges}
              timeSections={TIME_GROUPS.map((g) => g.name)}
              selectedTimes={state.selectedTimes}
              onToggleTime={state.toggleTime}
              onClearTimes={state.clearTimes}
              activities={state.activities}
              selectedActivities={state.selectedActivities}
              onToggleActivity={state.toggleActivity}
              onClearActivities={state.clearActivities}
              areas={state.areas}
              selectedAreas={state.selectedAreas}
              onToggleArea={state.toggleArea}
              onClearAreas={state.clearAreas}
              hasActiveFilters={state.hasActiveFilters}
              onClearAllFilters={state.clearAllFilters}
            />
          </aside>
          <EventListSection
            city={city}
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
      <Footer city={city} />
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