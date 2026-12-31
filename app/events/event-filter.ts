import type { Event } from '../lib/google-sheets';
import type { CityPriceConfig } from '../lib/cities';
import { parseHour } from './time-utils';
import { isFreeOrDonation, parseEventPrice } from './price-utils';
import { extractAnchorDate, isEventActiveOnDate } from './recurrence-utils';
import type { EventTypeFilter } from './filter-url-utils';

export type { EventTypeFilter };

export function isOneTimeEvent(ev: Pick<Event, 'frequency' | 'date'>): boolean {
  return (
    (ev.frequency || '').trim().toLowerCase() === 'one-time' ||
    Boolean((ev.date || '').trim())
  );
}

export type IndexedEvent = Event & {
  parsedHour: number;
  parsedPrice: number | null;
  isFreeOrDonationPrice: boolean;
  searchCorpus: string;
  activeDays: boolean[];
};

export type TimeGroup = {
  name: string;
  rangeLabel: string;
  predicate: (h: number) => boolean;
};

export const TIME_GROUPS: TimeGroup[] = [
  { name: 'Morning', rangeLabel: 'before 12pm', predicate: (h: number) => h < 12 },
  {
    name: 'Afternoon',
    rangeLabel: '12pm - 5pm',
    predicate: (h: number) => h >= 12 && h < 17,
  },
  {
    name: 'Evening',
    rangeLabel: '5pm - 8pm',
    predicate: (h: number) => h >= 17 && h < 20,
  },
  { name: 'Night', rangeLabel: '8pm+', predicate: (h: number) => h >= 20 },
];

export const TIME_RANGE_LABELS: Record<string, string> = Object.fromEntries(
  TIME_GROUPS.map((g) => [g.name, g.rangeLabel])
);

export function getEffectiveSelectedValues(
  selected: string[],
  allOptions: string[]
): string[] {
  if (allOptions.length > 1 && selected.length >= allOptions.length) {
    const selectedLower = new Set(selected.map((s) => s.trim().toLowerCase()));
    if (allOptions.every((opt) => selectedLower.has(opt.trim().toLowerCase()))) {
      return [];
    }
  }
  return selected;
}

const TAG_STYLE_RULES: { keywords: string[]; color: string; background: string }[] = [
  { keywords: ['science'], color: 'var(--tag-science-ink, #0f5c5c)', background: 'var(--tag-science-bg, #d3efec)' },
  { keywords: ['craft'], color: 'var(--tag-craft-ink, #8a3d0c)', background: 'var(--tag-craft-bg, #fde4cf)' },
  { keywords: ['food', 'drink'], color: 'var(--tag-food-ink, #6b5200)', background: 'var(--tag-food-bg, #f4eab8)' },
  { keywords: ['community', 'social'], color: 'var(--tag-community-ink, #3b4a54)', background: 'var(--tag-community-bg, #e1e7ea)' },
  { keywords: ['music', 'bluegrass'], color: 'var(--tag-music-ink, #5b2a86)', background: 'var(--tag-music-bg, #ecdcf7)' },
  { keywords: ['trivia'], color: 'var(--tag-trivia-ink, #2d3f7a)', background: 'var(--tag-trivia-bg, #dde4f7)' },
  { keywords: ['open mic', 'mic', 'comedy'], color: 'var(--tag-comedy-ink, #8a1f4f)', background: 'var(--tag-comedy-bg, #fbdce9)' },
  { keywords: ['dance', 'salsa', 'bachata'], color: 'var(--tag-dance-ink, #852b2b)', background: 'var(--tag-dance-bg, #f9dede)' },
  { keywords: ['sport', 'fitness', 'yoga', 'walk'], color: 'var(--tag-sport-ink, #1f6a42)', background: 'var(--tag-sport-bg, #d7f0df)' },
  { keywords: ['language', 'english', 'spanish'], color: 'var(--tag-language-ink, #2c4f7c)', background: 'var(--tag-language-bg, #dbe5f7)' },
];

export function getTagStyle(tag: string): { color: string; background: string } {
  const lower = (tag || '').trim().toLowerCase();
  const match = TAG_STYLE_RULES.find((rule) =>
    rule.keywords.some((kw) => lower.includes(kw))
  );
  return match
    ? { color: match.color, background: match.background }
    : { color: 'var(--tag-default-ink, #4f483e)', background: 'var(--tag-default-bg, #f3ead4)' };
}

export function indexEvents(
  events: Event[],
  rollingWeek: Date[],
  currencyCode: string = 'USD'
): IndexedEvent[] {
  return events.map((ev) => {
    const parsedHour = parseHour(ev.startTime);
    const freeOrDonation = isFreeOrDonation(ev.price);
    const parsedPrice = freeOrDonation ? 0 : parseEventPrice(ev.price, currencyCode);
    const ageList = Array.isArray(ev.ages) ? ev.ages : [];
    const activityList = Array.isArray(ev.activities) ? ev.activities : [];
    const cleanedFreqNotes = extractAnchorDate(ev.frequencyNotes).cleanedNotes;
    const searchCorpus = [
      ev.title,
      ev.venue,
      ev.organization,
      ev.location,
      ev.area,
      ev.age,
      ...ageList,
      ev.activity,
      ...activityList,
      ev.about,
      ev.notes,
      ev.frequency,
      cleanedFreqNotes,
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    return {
      ...ev,
      ages: ageList,
      activities: activityList,
      parsedHour,
      parsedPrice,
      isFreeOrDonationPrice: freeOrDonation,
      searchCorpus,
      activeDays: rollingWeek.map((day) => isEventActiveOnDate(ev, day)),
    };
  });
}

export function filterAndCountEvents(
  indexedEvents: IndexedEvent[],
  activeDayIdx: number,
  maxPrice: number,
  priceConfig: CityPriceConfig,
  selectedAges: string[],
  selectedTimes: string[],
  selectedActivities: string[],
  selectedAreas: string[],
  searchQuery: string,
  timeGroups: { name: string; predicate: (h: number) => boolean }[],
  eventType: EventTypeFilter = 'all'
): { currentList: IndexedEvent[]; dayCounts: number[]; allCount: number } {
  const dayCounts = [0, 0, 0, 0, 0, 0, 0, 0];
  const currentList: IndexedEvent[] = [];
  const queryTerms = searchQuery.trim()
    ? searchQuery.toLowerCase().trim().split(/\s+/).filter(Boolean)
    : null;
  const agesLower =
    selectedAges.length > 0 ? selectedAges.map((a) => a.toLowerCase()) : null;
  const activitiesLower =
    selectedActivities.length > 0
      ? selectedActivities.map((a) => a.toLowerCase())
      : null;
  const areasLower =
    selectedAreas.length > 0 ? selectedAreas.map((a) => a.toLowerCase()) : null;
  const isPriceFiltered = maxPrice < priceConfig.maxPrice;
  const isAllEvents = activeDayIdx === 7;
  let allCount = 0;

  for (const ev of indexedEvents) {
    if (eventType !== 'all' && isOneTimeEvent(ev) !== (eventType === 'one-time')) {
      continue;
    }
    if (isPriceFiltered) {
      if (maxPrice === 0) {
        if (!ev.isFreeOrDonationPrice) continue;
      } else if (!ev.isFreeOrDonationPrice) {
        if (ev.parsedPrice === null || ev.parsedPrice > maxPrice) continue;
      }
    }
    if (agesLower) {
      const ageList = ev.ages.length > 0 ? ev.ages : ev.age ? [ev.age] : [];
      if (!ageList.some((ageVal) => agesLower.includes(ageVal.trim().toLowerCase()))) {
        continue;
      }
    }
    if (selectedTimes.length > 0) {
      const hasStart = Boolean((ev.startTime || '').trim());
      const matchesTime =
        hasStart &&
        selectedTimes.some((tgName) =>
          timeGroups.find((g) => g.name === tgName)?.predicate(ev.parsedHour)
        );
      if (!matchesTime) continue;
    }
    if (
      activitiesLower &&
      !ev.activities.some((act) => activitiesLower.includes(act.trim().toLowerCase()))
    ) {
      continue;
    }
    if (areasLower && !areasLower.includes((ev.area || '').trim().toLowerCase())) {
      continue;
    }
    if (queryTerms && !queryTerms.every((term) => ev.searchCorpus.includes(term))) {
      continue;
    }

    allCount++;
    dayCounts[7]++;
    for (let d = 0; d < 7; d++) {
      if (ev.activeDays[d]) dayCounts[d]++;
    }
    if (isAllEvents || ev.activeDays[activeDayIdx]) {
      currentList.push(ev);
    }
  }

  currentList.sort((a, b) => {
    const aHasTime = Boolean((a.startTime || '').trim());
    const bHasTime = Boolean((b.startTime || '').trim());
    if (aHasTime !== bHasTime) return aHasTime ? -1 : 1;
    return a.parsedHour - b.parsedHour;
  });

  return { currentList, dayCounts, allCount };
}