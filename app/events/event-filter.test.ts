import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { CITIES, DEFAULT_USD_PRICE_CONFIG } from '../lib/cities';
import {
  TIME_GROUPS,
  TIME_RANGE_LABELS,
  filterAndCountEvents,
  getEffectiveSelectedValues,
  indexEvents,
  isOneTimeEvent,
} from './event-filter';
import { makeEvent } from './test-fixtures';

describe('filterAndCountEvents with Date-of-Month, Irregular Next, Age, and Time filters', () => {
  it('places Monthly 1st and Irregular Next events on their exact active date in the 7-day rolling week', () => {
    const rollingWeek = [
      new Date(2026, 11, 1),
      new Date(2026, 11, 2),
      new Date(2026, 11, 3),
      new Date(2026, 11, 4),
      new Date(2026, 11, 5),
      new Date(2026, 11, 6),
      new Date(2026, 11, 7),
    ];
    const events = [
      makeEvent({ id: '1', title: 'Friday Jam', dayOfWeek: 'Fri', startTime: '7:00 PM', price: 'Free' }),
      makeEvent({ id: '2', title: 'Community Potluck', dayOfWeek: 'Varies', frequency: 'Monthly, 1st', startTime: '5:00 PM', price: 'Free' }),
      makeEvent({
        id: '3',
        title: 'Artsy Fartsy',
        dayOfWeek: 'Sun',
        frequency: 'Monthly',
        frequencyNotes: 'Irregular — Next: 2026-12-06',
        startTime: '1p',
        price: 'Free',
      }),
      makeEvent({
        id: '4',
        title: 'Stale Irregular',
        dayOfWeek: 'Varies',
        frequency: 'Monthly',
        frequencyNotes: 'Irregular — Next: 2026-11-15',
        startTime: '',
        price: 'Free',
      }),
    ];
    const indexed = indexEvents(events, rollingWeek, 'USD');
    const timeGroups = [
      { name: 'Morning', predicate: (h: number) => h < 12 },
      { name: 'Afternoon', predicate: (h: number) => h >= 12 && h < 17 },
      { name: 'Evening', predicate: (h: number) => h >= 17 && h < 20 },
    ];

    assert.deepEqual(indexed[1].activeDays, [true, false, false, false, false, false, false]);
    assert.deepEqual(indexed[2].activeDays, [false, false, false, false, false, true, false]);
    assert.deepEqual(indexed[3].activeDays, [false, false, false, false, false, false, false]);

    const dec1Res = filterAndCountEvents(
      indexed,
      0,
      DEFAULT_USD_PRICE_CONFIG.maxPrice,
      DEFAULT_USD_PRICE_CONFIG,
      [],
      [],
      [],
      [],
      '',
      timeGroups
    );
    assert.deepEqual(dec1Res.currentList.map((e) => e.title), ['Community Potluck']);
    assert.equal(dec1Res.dayCounts[0], 1);
    assert.equal(dec1Res.dayCounts[3], 1);
    assert.equal(dec1Res.dayCounts[5], 1);
    assert.equal(dec1Res.allCount, 4);

    const searchOnDec1 = filterAndCountEvents(
      indexed,
      0,
      DEFAULT_USD_PRICE_CONFIG.maxPrice,
      DEFAULT_USD_PRICE_CONFIG,
      [],
      [],
      [],
      [],
      'artsy',
      timeGroups
    );
    assert.equal(searchOnDec1.currentList.length, 0);
    assert.equal(searchOnDec1.dayCounts[5], 1);
    assert.equal(searchOnDec1.allCount, 1);

    const allEventsTab = filterAndCountEvents(
      indexed,
      7,
      DEFAULT_USD_PRICE_CONFIG.maxPrice,
      DEFAULT_USD_PRICE_CONFIG,
      [],
      [],
      [],
      [],
      '',
      timeGroups
    );
    assert.equal(allEventsTab.currentList.length, 4);
    assert.equal(allEventsTab.currentList[3].title, 'Stale Irregular');
  });

  it('excludes blank startTime events from Time-of-day filter while keeping them unfiltered', () => {
    const rollingWeek = [
      new Date(2026, 11, 12),
      new Date(2026, 11, 13),
      new Date(2026, 11, 14),
      new Date(2026, 11, 15),
      new Date(2026, 11, 16),
      new Date(2026, 11, 17),
      new Date(2026, 11, 18),
    ];
    const events = [
      makeEvent({
        id: 'MDE0231',
        title: 'Artists Club',
        dayOfWeek: 'Varies',
        frequency: 'Monthly',
        frequencyNotes: 'Irregular — Next: 2026-12-12',
        startTime: '',
        endTime: '',
      }),
    ];
    const indexed = indexEvents(events, rollingWeek, 'COP');
    const timeGroups = [{ name: 'Evening', predicate: (h: number) => h >= 17 && h < 20 }];

    const noTimeFilter = filterAndCountEvents(
      indexed,
      0,
      100,
      CITIES['medellin-colombia'].priceConfig!,
      [],
      [],
      [],
      [],
      '',
      timeGroups
    );
    assert.equal(noTimeFilter.currentList.length, 1);

    const eveningFilter = filterAndCountEvents(
      indexed,
      0,
      100,
      CITIES['medellin-colombia'].priceConfig!,
      [],
      ['Evening'],
      [],
      [],
      '',
      timeGroups
    );
    assert.equal(eveningFilter.currentList.length, 0);
  });

  it('filters by selectedAges and includes age in searchCorpus', () => {
    const rollingWeek = [
      new Date(2026, 0, 2),
      new Date(2026, 0, 3),
      new Date(2026, 0, 4),
      new Date(2026, 0, 5),
      new Date(2026, 0, 6),
      new Date(2026, 0, 7),
      new Date(2026, 0, 8),
    ];
    const events = [
      makeEvent({ id: '1', title: 'Brewery Trivia', dayOfWeek: 'Fri', age: '21+', ages: ['21+'] }),
      makeEvent({ id: '2', title: 'Park Storytime', dayOfWeek: 'Fri', age: 'All ages', ages: ['All ages'] }),
      makeEvent({ id: '3', title: 'Board Game Cafe', dayOfWeek: 'Fri', age: 'Teens, Adults', ages: ['Teens', 'Adults'] }),
    ];
    const indexed = indexEvents(events, rollingWeek, 'USD');
    const timeGroups = [{ name: 'Evening', predicate: (h: number) => h >= 17 && h < 20 }];

    const age21Plus = filterAndCountEvents(
      indexed,
      0,
      DEFAULT_USD_PRICE_CONFIG.maxPrice,
      DEFAULT_USD_PRICE_CONFIG,
      ['21+'],
      [],
      [],
      [],
      '',
      timeGroups
    );
    assert.deepEqual(age21Plus.currentList.map((e) => e.title), ['Brewery Trivia']);
    assert.equal(age21Plus.dayCounts[0], 1);

    const multiAge = filterAndCountEvents(
      indexed,
      0,
      DEFAULT_USD_PRICE_CONFIG.maxPrice,
      DEFAULT_USD_PRICE_CONFIG,
      ['all ages', 'teens'],
      [],
      [],
      [],
      '',
      timeGroups
    );
    assert.deepEqual(
      multiAge.currentList.map((e) => e.title),
      ['Park Storytime', 'Board Game Cafe']
    );

    const searchByAge = filterAndCountEvents(
      indexed,
      0,
      DEFAULT_USD_PRICE_CONFIG.maxPrice,
      DEFAULT_USD_PRICE_CONFIG,
      [],
      [],
      [],
      [],
      '21+',
      timeGroups
    );
    assert.deepEqual(searchByAge.currentList.map((e) => e.title), ['Brewery Trivia']);
  });

  it('filters sliding-scale USD events and lower-tier parenthetical COP prices by lowest general entry', () => {
    const rollingWeek = [
      new Date(2026, 0, 1),
      new Date(2026, 0, 2),
      new Date(2026, 0, 3),
      new Date(2026, 0, 4),
      new Date(2026, 0, 5),
      new Date(2026, 0, 6),
      new Date(2026, 0, 7),
    ];
    const timeGroups = [{ name: 'Evening', predicate: (h: number) => h >= 17 && h < 20 }];

    const usdEvents = [
      makeEvent({ id: 'FOCO0411', title: 'Contra Dance', dayOfWeek: 'Thu', price: '$10-$20 Sliding Scale' }),
      makeEvent({ id: 'FOCO0107', title: 'Nerd Nite', dayOfWeek: 'Thu', price: '$8 ($4 Students)' }),
    ];
    const usdIndexed = indexEvents(usdEvents, rollingWeek, 'USD');

    assert.equal(
      filterAndCountEvents(usdIndexed, 0, 0, DEFAULT_USD_PRICE_CONFIG, [], [], [], [], '', timeGroups).currentList.length,
      0
    );
    assert.deepEqual(
      filterAndCountEvents(usdIndexed, 0, 5, DEFAULT_USD_PRICE_CONFIG, [], [], [], [], '', timeGroups).currentList.map((e) => e.id),
      []
    );
    assert.deepEqual(
      filterAndCountEvents(usdIndexed, 0, 8, DEFAULT_USD_PRICE_CONFIG, [], [], [], [], '', timeGroups).currentList.map((e) => e.id),
      ['FOCO0107']
    );
    assert.deepEqual(
      filterAndCountEvents(usdIndexed, 0, 10, DEFAULT_USD_PRICE_CONFIG, [], [], [], [], '', timeGroups).currentList.map((e) => e.id),
      ['FOCO0411', 'FOCO0107']
    );

    const copConfig = CITIES['medellin-colombia'].priceConfig!;
    const copEvents = [
      makeEvent({ id: 'MDE0025', title: 'Dancefree', dayOfWeek: 'Thu', price: '17k COP (7k COP before 7:30p)' }),
      makeEvent({ id: 'MDE0142', title: 'Bachata Social', dayOfWeek: 'Thu', price: '22k COP (18k COP Social Only)' }),
      makeEvent({ id: 'MDE0056', title: 'Member Salsa', dayOfWeek: 'Thu', price: '20k COP (Free for Members)' }),
    ];
    const copIndexed = indexEvents(copEvents, rollingWeek, 'COP');

    assert.deepEqual(
      filterAndCountEvents(copIndexed, 0, 10, copConfig, [], [], [], [], '', timeGroups).currentList.map((e) => e.id),
      ['MDE0025']
    );
    assert.deepEqual(
      filterAndCountEvents(copIndexed, 0, 20, copConfig, [], [], [], [], '', timeGroups).currentList.map((e) => e.id),
      ['MDE0025', 'MDE0142', 'MDE0056']
    );
  });

  it('filters by selectedAreas strictly on event.area and preserves area on matching events', () => {
    const rollingWeek = [
      new Date(2026, 0, 5),
      new Date(2026, 0, 6),
      new Date(2026, 0, 7),
      new Date(2026, 0, 8),
      new Date(2026, 0, 9),
      new Date(2026, 0, 10),
      new Date(2026, 0, 11),
    ];
    const copConfig = CITIES['medellin-colombia'].priceConfig!;
    const timeGroups = [{ name: 'Evening', predicate: (h: number) => h >= 17 && h < 20 }];
    const events = [
      makeEvent({ id: 'MDE1-mon', title: 'Muévete Salsa', dayOfWeek: 'Mon', area: 'Buenos Aires' }),
      makeEvent({ id: 'MDE1-wed', title: 'Muévete Salsa', dayOfWeek: 'Wed', area: 'Buenos Aires' }),
      makeEvent({
        id: 'MDE2-mon',
        title: 'Muévete Salsa Unlabeled',
        dayOfWeek: 'Mon',
        area: '',
        location: 'Parque de Buenos Aires',
      }),
    ];
    const indexed = indexEvents(events, rollingWeek, 'COP');

    const byArea = filterAndCountEvents(
      indexed,
      7,
      copConfig.maxPrice,
      copConfig,
      [],
      [],
      [],
      ['Buenos Aires'],
      '',
      timeGroups
    );
    assert.deepEqual(
      byArea.currentList.map((e) => ({ id: e.id, area: e.area })),
      [
        { id: 'MDE1-mon', area: 'Buenos Aires' },
        { id: 'MDE1-wed', area: 'Buenos Aires' },
      ]
    );
  });

  it('provides shorthand time range labels and treats full multi-option selection as unfiltered until unchecked', () => {
    assert.deepEqual(TIME_RANGE_LABELS, {
      Morning: 'before 12pm',
      Afternoon: '12pm - 5pm',
      Evening: '5pm - 8pm',
      Night: '8pm+',
    });
    assert.equal(TIME_GROUPS.find((g) => g.name === 'Evening')?.predicate(17), true);
    assert.equal(TIME_GROUPS.find((g) => g.name === 'Evening')?.predicate(20), false);
    assert.equal(TIME_GROUPS.find((g) => g.name === 'Night')?.predicate(20), true);

    const allTimes = TIME_GROUPS.map((g) => g.name);
    assert.deepEqual(getEffectiveSelectedValues(allTimes, allTimes), []);
    assert.deepEqual(
      getEffectiveSelectedValues(['morning', 'afternoon', 'evening', 'night'], allTimes),
      []
    );
    assert.deepEqual(
      getEffectiveSelectedValues(['Afternoon', 'Evening', 'Night'], allTimes),
      ['Afternoon', 'Evening', 'Night']
    );
    assert.deepEqual(getEffectiveSelectedValues(['21+'], ['21+']), ['21+']);

    const rollingWeek = [
      new Date(2026, 0, 2),
      new Date(2026, 0, 3),
      new Date(2026, 0, 4),
      new Date(2026, 0, 5),
      new Date(2026, 0, 6),
      new Date(2026, 0, 7),
      new Date(2026, 0, 8),
    ];
    const events = [
      makeEvent({ id: '1', title: 'Morning Coffee', dayOfWeek: 'Fri', startTime: '9:00 AM' }),
      makeEvent({ id: '2', title: 'Evening Quiz', dayOfWeek: 'Fri', startTime: '7:00 PM' }),
      makeEvent({ id: '3', title: 'Flexible Hangout', dayOfWeek: 'Fri', startTime: '' }),
    ];
    const indexed = indexEvents(events, rollingWeek, 'USD');

    const allSelectedResult = filterAndCountEvents(
      indexed,
      0,
      DEFAULT_USD_PRICE_CONFIG.maxPrice,
      DEFAULT_USD_PRICE_CONFIG,
      [],
      getEffectiveSelectedValues(allTimes, allTimes),
      [],
      [],
      '',
      TIME_GROUPS
    );
    assert.deepEqual(
      allSelectedResult.currentList.map((e) => e.title),
      ['Morning Coffee', 'Evening Quiz', 'Flexible Hangout']
    );

    const withoutMorningResult = filterAndCountEvents(
      indexed,
      0,
      DEFAULT_USD_PRICE_CONFIG.maxPrice,
      DEFAULT_USD_PRICE_CONFIG,
      [],
      getEffectiveSelectedValues(['Afternoon', 'Evening', 'Night'], allTimes),
      [],
      [],
      '',
      TIME_GROUPS
    );
    assert.deepEqual(withoutMorningResult.currentList.map((e) => e.title), ['Evening Quiz']);
  });
});

describe('one-time event type filter', () => {
  const rollingWeek = Array.from({ length: 7 }, (_, i) => new Date(2026, 11, 31 + i));
  const events = [
    makeEvent({ id: 'r1', title: 'Weekly Trivia', dayOfWeek: 'Thu', frequency: 'Weekly', startTime: '7p', price: 'Free' }),
    makeEvent({ id: 'o1', title: 'NYE Party', dayOfWeek: 'Thu', frequency: 'One-time', date: '2026-12-31', startTime: '9p', price: '20k COP' }),
    makeEvent({ id: 'o2', title: 'Dated Show', dayOfWeek: 'Thu', frequency: '', date: '2026-12-31', startTime: '8p', price: 'Free' }),
  ];
  const indexed = indexEvents(events, rollingWeek, 'COP');
  const run = (eventType: 'all' | 'recurring' | 'one-time') =>
    filterAndCountEvents(indexed, 7, 100, CITIES['medellin-colombia'].priceConfig!, [], [], [], [], '', TIME_GROUPS, eventType);

  it('detects one-time by frequency or date', () => {
    assert.equal(isOneTimeEvent(events[0]), false);
    assert.equal(isOneTimeEvent(events[1]), true);
    assert.equal(isOneTimeEvent(events[2]), true);
  });
  it('filters all / recurring / one-time', () => {
    assert.equal(run('all').allCount, 3);
    assert.deepEqual(run('recurring').currentList.map((e) => e.title), ['Weekly Trivia']);
    assert.deepEqual(run('one-time').currentList.map((e) => e.title).sort(), ['Dated Show', 'NYE Party']);
  });
});
