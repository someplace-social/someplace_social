import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  ensureExternalUrl,
  extractAnchorDate,
  filterAndCountEvents,
  formatPriceReadout,
  formatRecurrenceText,
  getEffectivePriceConfig,
  indexEvents,
  isDateRecurringEvent,
  isEventActiveOnDate,
  isFreeOrDonation,
  isMonthActive,
  parseEventPrice,
  parseIrregularNextDate,
} from './utils';
import { expandEventSchedules } from './schedule-splitter';
import { makeEvent } from './test-fixtures';
import { CITIES, DEFAULT_USD_PRICE_CONFIG } from '../lib/cities';

const jan1Thu = new Date(2026, 0, 1);
const jan2Fri = new Date(2026, 0, 2);
const jan3Sat = new Date(2026, 0, 3);
const jan4Sun = new Date(2026, 0, 4);
const jan5Mon = new Date(2026, 0, 5);
const jan7Wed = new Date(2026, 0, 7);
const jan9Fri = new Date(2026, 0, 9);
const jan12Mon = new Date(2026, 0, 12);
const jan15Thu = new Date(2026, 0, 15);
const jan16Fri = new Date(2026, 0, 16);
const jan23Fri = new Date(2026, 0, 23);
const jan25Sun = new Date(2026, 0, 25);
const jan30Fri = new Date(2026, 0, 30);
const jan31Sat = new Date(2026, 0, 31);
const feb1Sun = new Date(2026, 1, 1);
const feb3Tue = new Date(2026, 1, 3);
const feb4Wed = new Date(2026, 1, 4);
const feb5Thu = new Date(2026, 1, 5);
const feb6Fri = new Date(2026, 1, 6);
const feb10Tue = new Date(2026, 1, 10);
const feb13Fri = new Date(2026, 1, 13);
const feb17Tue = new Date(2026, 1, 17);
const feb18Wed = new Date(2026, 1, 18);
const feb19Thu = new Date(2026, 1, 19);
const feb20Fri = new Date(2026, 1, 20);
const feb27Fri = new Date(2026, 1, 27);
const feb28Sat = new Date(2026, 1, 28);
const mar3Tue = new Date(2026, 2, 3);
const mar6Fri = new Date(2026, 2, 6);
const mar13Fri = new Date(2026, 2, 13);
const mar17Tue = new Date(2026, 2, 17);
const mar20Fri = new Date(2026, 2, 20);
const mar31Tue = new Date(2026, 2, 31);
const dec6Sun = new Date(2026, 11, 6);
const dec12Sat = new Date(2026, 11, 12);
const dec13Sun = new Date(2026, 11, 13);
const dec19Sat = new Date(2026, 11, 19);

describe('isEventActiveOnDate frequency parsing', () => {
  it('handles Weekly and Weekly, Sat & Sun', () => {
    const weeklyFri = makeEvent({ frequency: 'Weekly', dayOfWeek: 'Fri' });
    assert.equal(isEventActiveOnDate(weeklyFri, jan2Fri), true);
    assert.equal(isEventActiveOnDate(weeklyFri, jan9Fri), true);
    assert.equal(isEventActiveOnDate(weeklyFri, jan3Sat), false);
    const weekendEv = makeEvent({ frequency: 'Weekly, Sat & Sun', dayOfWeek: 'Sat, Sun' });
    assert.equal(isEventActiveOnDate(weekendEv, jan3Sat), true);
    assert.equal(isEventActiveOnDate(weekendEv, jan4Sun), true);
    assert.equal(isEventActiveOnDate(weekendEv, jan5Mon), false);
  });

  it('handles Multi-day rows with Sat & Sun appearing under each day', () => {
    const multiDay = makeEvent({ frequency: 'Weekly', dayOfWeek: 'Sat & Sun' });
    assert.equal(isEventActiveOnDate(multiDay, jan3Sat), true);
    assert.equal(isEventActiveOnDate(multiDay, jan4Sun), true);
    assert.equal(isEventActiveOnDate(multiDay, jan5Mon), false);
  });

  it('handles Twice-weekly with Mon & Wed and Twice-weekly, Wed & Fri', () => {
    const monWed = makeEvent({ frequency: 'Twice-weekly', dayOfWeek: 'Mon & Wed' });
    assert.equal(isEventActiveOnDate(monWed, jan5Mon), true);
    assert.equal(isEventActiveOnDate(monWed, jan7Wed), true);
    assert.equal(isEventActiveOnDate(monWed, jan2Fri), false);
    const wedFri = makeEvent({ frequency: 'Twice-weekly, Wed & Fri', dayOfWeek: 'Wed, Fri' });
    assert.equal(isEventActiveOnDate(wedFri, jan7Wed), true);
    assert.equal(isEventActiveOnDate(wedFri, jan9Fri), true);
    assert.equal(isEventActiveOnDate(wedFri, jan5Mon), false);
  });

  it('handles Plain Bi-weekly rows without anchor week by showing them on their weekday', () => {
    const variations = [
      { frequency: 'Bi-weekly', frequencyNotes: '' },
      { frequency: 'Biweekly', frequencyNotes: '' },
      { frequency: 'bi weekly', frequencyNotes: '' },
      { frequency: 'Every other week', frequencyNotes: '' },
      { frequency: 'Every 2 weeks', frequencyNotes: '' },
      { frequency: 'Alternating weeks', frequencyNotes: '' },
      { frequency: '', frequencyNotes: 'Every other week' },
    ];
    for (const v of variations) {
      const ev = makeEvent({ ...v, dayOfWeek: 'Fri' });
      assert.equal(isEventActiveOnDate(ev, jan2Fri), true, `${v.frequency || v.frequencyNotes} on Fri W1`);
      assert.equal(isEventActiveOnDate(ev, jan9Fri), true, `${v.frequency || v.frequencyNotes} on Fri W2`);
      assert.equal(isEventActiveOnDate(ev, jan3Sat), false, `${v.frequency || v.frequencyNotes} on Sat`);
    }
    const biweeklyMon = makeEvent({ frequency: 'Bi-weekly', dayOfWeek: 'Mon' });
    assert.equal(isEventActiveOnDate(biweeklyMon, jan5Mon), true);
    assert.equal(isEventActiveOnDate(biweeklyMon, jan12Mon), true);
  });

  it('handles bare Bi-weekly events with Anchor: YYYY-MM-DD across weeks, DST, and year boundaries', () => {
    const anchoredFri = makeEvent({
      frequency: 'Bi-weekly',
      frequencyNotes: 'Anchor: 2026-01-02',
      dayOfWeek: 'Fri',
    });
    assert.equal(isEventActiveOnDate(anchoredFri, jan2Fri), true);
    assert.equal(isEventActiveOnDate(anchoredFri, jan9Fri), false);
    assert.equal(isEventActiveOnDate(anchoredFri, jan16Fri), true);
    assert.equal(isEventActiveOnDate(anchoredFri, jan23Fri), false);
    assert.equal(isEventActiveOnDate(anchoredFri, jan30Fri), true);
    assert.equal(isEventActiveOnDate(anchoredFri, feb6Fri), false);
    assert.equal(isEventActiveOnDate(anchoredFri, feb13Fri), true);
    assert.equal(isEventActiveOnDate(anchoredFri, jan3Sat), false);

    const dstAnchored = makeEvent({
      frequency: 'Bi-weekly',
      frequencyNotes: 'Anchor: 2026-02-27',
      dayOfWeek: 'Fri',
    });
    assert.equal(isEventActiveOnDate(dstAnchored, feb27Fri), true);
    assert.equal(isEventActiveOnDate(dstAnchored, mar6Fri), false);
    assert.equal(isEventActiveOnDate(dstAnchored, mar13Fri), true);
    assert.equal(isEventActiveOnDate(dstAnchored, mar20Fri), false);

    const yearBoundaryAnchored = makeEvent({
      frequency: 'Bi-weekly',
      frequencyNotes: 'Anchor: 2026-12-18',
      dayOfWeek: 'Fri',
    });
    assert.equal(isEventActiveOnDate(yearBoundaryAnchored, new Date(2026, 11, 18)), true);
    assert.equal(isEventActiveOnDate(yearBoundaryAnchored, new Date(2026, 11, 25)), false);
    assert.equal(isEventActiveOnDate(yearBoundaryAnchored, new Date(2027, 0, 1)), true);
    assert.equal(isEventActiveOnDate(yearBoundaryAnchored, new Date(2027, 0, 8)), false);

    const weekendAnchored = makeEvent({
      frequency: 'Bi-weekly',
      frequencyNotes: 'Anchor: 2026-01-03',
      dayOfWeek: 'Sat, Sun',
    });
    assert.equal(isEventActiveOnDate(weekendAnchored, jan3Sat), true);
    assert.equal(isEventActiveOnDate(weekendAnchored, jan4Sun), true);
    assert.equal(isEventActiveOnDate(weekendAnchored, new Date(2026, 0, 10)), false);
    assert.equal(isEventActiveOnDate(weekendAnchored, new Date(2026, 0, 11)), false);
    assert.equal(isEventActiveOnDate(weekendAnchored, new Date(2026, 0, 17)), true);
    assert.equal(isEventActiveOnDate(weekendAnchored, new Date(2026, 0, 18)), true);

    const invalidAnchor = makeEvent({
      frequency: 'Bi-weekly',
      frequencyNotes: 'Anchor: 2026-02-30',
      dayOfWeek: 'Fri',
    });
    assert.equal(isEventActiveOnDate(invalidAnchor, jan2Fri), true);
    assert.equal(isEventActiveOnDate(invalidAnchor, jan9Fri), true);
  });

  it('strips Anchor: YYYY-MM-DD before all other Frequency Notes parsing and display formatting', () => {
    assert.deepEqual(extractAnchorDate('Anchor: 2026-01-02'), {
      anchorDate: new Date(2026, 0, 2),
      cleanedNotes: '',
    });
    assert.deepEqual(extractAnchorDate('May-Sep; Anchor: 2026-05-01'), {
      anchorDate: new Date(2026, 4, 1),
      cleanedNotes: 'May-Sep',
    });
    assert.deepEqual(extractAnchorDate('Anchor: 2026-05-01; May-Sep'), {
      anchorDate: new Date(2026, 4, 1),
      cleanedNotes: 'May-Sep',
    });
    assert.deepEqual(extractAnchorDate('May-Sep; Anchor: 2026-05-01; Odd months'), {
      anchorDate: new Date(2026, 4, 1),
      cleanedNotes: 'May-Sep; Odd months',
    });

    assert.equal(formatRecurrenceText('Bi-weekly', 'Anchor: 2026-01-02'), 'Bi-weekly');
    assert.equal(
      formatRecurrenceText('Bi-weekly', 'May-Sep; Anchor: 2026-05-01'),
      'Bi-weekly · May-Sep'
    );

    const seasonalAnchored = makeEvent({
      frequency: 'Bi-weekly',
      frequencyNotes: 'May-Sep; Anchor: 2026-05-01',
      dayOfWeek: 'Fri',
    });
    assert.equal(isEventActiveOnDate(seasonalAnchored, new Date(2026, 4, 1)), true);
    assert.equal(isEventActiveOnDate(seasonalAnchored, new Date(2026, 4, 8)), false);
    assert.equal(isEventActiveOnDate(seasonalAnchored, new Date(2026, 4, 15)), true);
    assert.equal(isEventActiveOnDate(seasonalAnchored, jan2Fri), false);

    const bareMonthlyWithAnchor = makeEvent({
      dayOfWeek: 'Varies',
      frequency: 'Monthly',
      frequencyNotes: 'Anchor: 2026-01-15',
    });
    assert.equal(isEventActiveOnDate(bareMonthlyWithAnchor, jan15Thu), false);

    const ordinalWithAnchor = makeEvent({
      dayOfWeek: 'Fri',
      frequency: 'Bi-weekly',
      frequencyNotes: '1st & 3rd Fri; Anchor: 2026-01-09',
    });
    assert.equal(isEventActiveOnDate(ordinalWithAnchor, jan2Fri), true);
    assert.equal(isEventActiveOnDate(ordinalWithAnchor, jan9Fri), false);
    assert.equal(isEventActiveOnDate(ordinalWithAnchor, jan16Fri), true);
  });

  it('respects explicit Odd weeks and Even weeks anchor rules for Bi-weekly', () => {
    const oddEv = makeEvent({
      frequency: 'Bi-weekly',
      frequencyNotes: 'Odd weeks',
      dayOfWeek: 'Fri',
    });
    assert.equal(isEventActiveOnDate(oddEv, jan2Fri), true);
    assert.equal(isEventActiveOnDate(oddEv, jan9Fri), false);
    assert.equal(isEventActiveOnDate(oddEv, jan16Fri), true);
    assert.equal(isEventActiveOnDate(oddEv, jan23Fri), false);
    const evenEv = makeEvent({
      frequency: 'Biweekly',
      frequencyNotes: 'Even weeks',
      dayOfWeek: 'Fri',
    });
    assert.equal(isEventActiveOnDate(evenEv, jan2Fri), false);
    assert.equal(isEventActiveOnDate(evenEv, jan9Fri), true);
  });

  it('handles Week-of-month patterns including 1st & 3rd Tue and 1st, 3rd & 5th Tue with plural weekdays', () => {
    const ev = makeEvent({
      frequency: 'Bi-weekly',
      frequencyNotes: '2nd & 4th Fri',
      dayOfWeek: 'Fri',
    });
    assert.equal(isEventActiveOnDate(ev, jan2Fri), false);
    assert.equal(isEventActiveOnDate(ev, jan9Fri), true);
    assert.equal(isEventActiveOnDate(ev, jan16Fri), false);
    assert.equal(isEventActiveOnDate(ev, jan23Fri), true);
    assert.equal(isEventActiveOnDate(ev, jan30Fri), false);
    assert.equal(isEventActiveOnDate(ev, feb6Fri), false);
    assert.equal(isEventActiveOnDate(ev, feb13Fri), true);

    const fifthTueEv = makeEvent({
      frequency: 'Bi-weekly, 1st, 3rd & 5th Tue',
      dayOfWeek: 'Tue',
    });
    assert.equal(isEventActiveOnDate(fifthTueEv, feb10Tue), false);
    assert.equal(isEventActiveOnDate(fifthTueEv, feb17Tue), true);
    assert.equal(isEventActiveOnDate(fifthTueEv, mar3Tue), true);
    assert.equal(isEventActiveOnDate(fifthTueEv, mar17Tue), true);
    assert.equal(isEventActiveOnDate(fifthTueEv, mar31Tue), true);

    const pluralTue = makeEvent({
      frequency: 'Monthly, 1st & 3rd Tuesdays',
      dayOfWeek: 'Tue',
    });
    assert.equal(isEventActiveOnDate(pluralTue, feb3Tue), true);
    assert.equal(isEventActiveOnDate(pluralTue, feb10Tue), false);
    assert.equal(isEventActiveOnDate(pluralTue, feb17Tue), true);
  });

  it('keeps bare Monthly without ordinal or Next date directory-only instead of guessing 1st occurrence', () => {
    for (const freq of ['Monthly', 'Once a month', 'Every month']) {
      const ev = makeEvent({ frequency: freq, frequencyNotes: '', dayOfWeek: 'Fri' });
      assert.equal(isEventActiveOnDate(ev, jan2Fri), false, `${freq} on 1st Fri`);
      assert.equal(isEventActiveOnDate(ev, jan9Fri), false, `${freq} on 2nd Fri`);
      assert.equal(isEventActiveOnDate(ev, feb6Fri), false, `${freq} on Feb 1st Fri`);
    }
  });

  it('handles Monthly with Last, Final, and 1st & Last ordinals', () => {
    const lastEv = makeEvent({
      frequency: 'Monthly',
      frequencyNotes: 'Last Fri',
      dayOfWeek: 'Fri',
    });
    assert.equal(isEventActiveOnDate(lastEv, jan23Fri), false);
    assert.equal(isEventActiveOnDate(lastEv, jan30Fri), true);
    assert.equal(isEventActiveOnDate(lastEv, feb20Fri), false);
    assert.equal(isEventActiveOnDate(lastEv, feb27Fri), true);
    const finalEv = makeEvent({
      frequency: 'Monthly',
      frequencyNotes: 'Final Fri',
      dayOfWeek: 'Fri',
    });
    assert.equal(isEventActiveOnDate(finalEv, jan23Fri), false);
    assert.equal(isEventActiveOnDate(finalEv, jan30Fri), true);
    assert.equal(isEventActiveOnDate(finalEv, feb27Fri), true);
    const firstAndLastSun = makeEvent({
      frequency: 'Monthly, 1st & Last Sun',
      dayOfWeek: 'Sun',
    });
    assert.equal(isEventActiveOnDate(firstAndLastSun, jan4Sun), true);
    assert.equal(isEventActiveOnDate(firstAndLastSun, jan25Sun), true);
    assert.equal(isEventActiveOnDate(firstAndLastSun, new Date(2026, 0, 11)), false);
  });

  it('handles numeric week lists and slash ordinals like weeks 1 & 3 and 1st/3rd', () => {
    const weeksListEv = makeEvent({
      frequency: 'Monthly',
      frequencyNotes: 'weeks 1 & 3',
      dayOfWeek: 'Fri',
    });
    assert.equal(isEventActiveOnDate(weeksListEv, jan2Fri), true);
    assert.equal(isEventActiveOnDate(weeksListEv, jan9Fri), false);
    assert.equal(isEventActiveOnDate(weeksListEv, jan16Fri), true);
    assert.equal(isEventActiveOnDate(weeksListEv, jan23Fri), false);
    const slashEv = makeEvent({
      frequency: 'Monthly',
      frequencyNotes: '1st/3rd',
      dayOfWeek: 'Fri',
    });
    assert.equal(isEventActiveOnDate(slashEv, jan2Fri), true);
    assert.equal(isEventActiveOnDate(slashEv, jan9Fri), false);
    assert.equal(isEventActiveOnDate(slashEv, jan16Fri), true);
    assert.equal(isEventActiveOnDate(slashEv, jan23Fri), false);
    const commaAndEv = makeEvent({
      frequency: 'Monthly',
      frequencyNotes: 'weeks 1, 3, and 5',
      dayOfWeek: 'Fri',
    });
    assert.equal(isEventActiveOnDate(commaAndEv, jan2Fri), true);
    assert.equal(isEventActiveOnDate(commaAndEv, jan9Fri), false);
    assert.equal(isEventActiveOnDate(commaAndEv, jan30Fri), true);
  });

  it('handles Date-of-Month recurring rows (Monthly 1st, 15th, Last day) with Day of Week = Varies', () => {
    const potluck = makeEvent({
      title: 'Community Potluck',
      dayOfWeek: 'Varies',
      frequency: 'Monthly, 1st',
    });
    assert.equal(isDateRecurringEvent(potluck), true);
    assert.equal(isEventActiveOnDate(potluck, jan1Thu), true);
    assert.equal(isEventActiveOnDate(potluck, jan2Fri), false);
    assert.equal(isEventActiveOnDate(potluck, feb1Sun), true);

    const midMonth = makeEvent({
      title: 'Book Swap',
      dayOfWeek: 'Varies',
      frequency: 'Monthly, 15th',
    });
    assert.equal(isDateRecurringEvent(midMonth), true);
    assert.equal(isEventActiveOnDate(midMonth, jan15Thu), true);
    assert.equal(isEventActiveOnDate(midMonth, jan16Fri), false);

    const lastDay = makeEvent({
      title: 'End of Month Party',
      dayOfWeek: 'Varies',
      frequency: 'Monthly, Last day',
    });
    assert.equal(isDateRecurringEvent(lastDay), true);
    assert.equal(isEventActiveOnDate(lastDay, jan31Sat), true);
    assert.equal(isEventActiveOnDate(lastDay, jan30Fri), false);
    assert.equal(isEventActiveOnDate(lastDay, feb28Sat), true);
  });

  it('handles Bi-monthly as twice-monthly and Every other month / Odd/Even Months Only for 2-month cycles', () => {
    const twiceMonthly = makeEvent({
      frequency: 'Bi-monthly',
      frequencyNotes: '',
      dayOfWeek: 'Fri',
    });
    assert.equal(isEventActiveOnDate(twiceMonthly, jan2Fri), true);
    assert.equal(isEventActiveOnDate(twiceMonthly, feb6Fri), true);

    const pairedBiMonthlyEv = makeEvent({
      frequency: 'Bi-monthly, 1st Wed & 3rd Thu',
      dayOfWeek: 'Wed, Thu',
    });
    assert.equal(isEventActiveOnDate(pairedBiMonthlyEv, jan7Wed), true);
    assert.equal(isEventActiveOnDate(pairedBiMonthlyEv, feb4Wed), true);
    assert.equal(isEventActiveOnDate(pairedBiMonthlyEv, feb5Thu), false);
    assert.equal(isEventActiveOnDate(pairedBiMonthlyEv, feb18Wed), false);
    assert.equal(isEventActiveOnDate(pairedBiMonthlyEv, feb19Thu), true);
    assert.equal(isEventActiveOnDate(pairedBiMonthlyEv, feb3Tue), false);

    for (const freq of ['Every other month', 'Every 2 months']) {
      const ev = makeEvent({ frequency: freq, frequencyNotes: '', dayOfWeek: 'Fri' });
      assert.equal(isEventActiveOnDate(ev, jan2Fri), false, `${freq} in Jan (odd)`);
      assert.equal(isEventActiveOnDate(ev, feb6Fri), true, `${freq} in Feb (even)`);
    }

    const oddMonthsEv = makeEvent({
      frequency: 'Monthly, 1st Fri',
      frequencyNotes: 'Odd Months Only',
      dayOfWeek: 'Fri',
    });
    assert.equal(isEventActiveOnDate(oddMonthsEv, jan2Fri), true);
    assert.equal(isEventActiveOnDate(oddMonthsEv, feb6Fri), false);

    const evenMonthsEv = makeEvent({
      frequency: 'Monthly, 1st Fri',
      frequencyNotes: 'Even Months Only',
      dayOfWeek: 'Fri',
    });
    assert.equal(isEventActiveOnDate(evenMonthsEv, jan2Fri), false);
    assert.equal(isEventActiveOnDate(evenMonthsEv, feb6Fri), true);
  });

  it('handles Irregular — Next: YYYY-MM-DD and degrades gracefully when stale or invalid', () => {
    assert.deepEqual(parseIrregularNextDate('Irregular — Next: 2026-12-12'), {
      year: 2026,
      month: 12,
      day: 12,
    });
    assert.deepEqual(parseIrregularNextDate('Irregular — Next: 2026-12-06; day and time vary'), {
      year: 2026,
      month: 12,
      day: 6,
    });
    assert.equal(parseIrregularNextDate('Irregular — Next: 2026-02-30'), null);
    assert.equal(parseIrregularNextDate('Irregular — weekday varies'), null);

    const artistsClub = makeEvent({
      id: 'MDE0231',
      dayOfWeek: 'Varies',
      frequency: 'Monthly',
      frequencyNotes: 'Irregular — Next: 2026-12-12; day and time vary',
      startTime: '',
      endTime: '',
    });
    assert.equal(isEventActiveOnDate(artistsClub, dec12Sat), true);
    assert.equal(isEventActiveOnDate(artistsClub, dec6Sun), false);
    assert.equal(isEventActiveOnDate(artistsClub, dec19Sat), false);

    const artsyFartsy = makeEvent({
      id: 'FOCO0596',
      dayOfWeek: 'Sun',
      frequency: 'Monthly',
      frequencyNotes: 'Irregular — Next: 2026-12-06',
    });
    assert.equal(isEventActiveOnDate(artsyFartsy, dec6Sun), true);
    assert.equal(isEventActiveOnDate(artsyFartsy, dec13Sun), false);

    const proseIrregular = makeEvent({
      id: 'FOCO0201',
      dayOfWeek: 'Sun',
      frequency: 'Monthly',
      frequencyNotes:
        'Monthly on Sundays, but not on a fixed week: Nov 22, 2026 is the 4th Sunday; 2nd Sundays in 2027.',
    });
    assert.equal(isEventActiveOnDate(proseIrregular, dec13Sun), false);
  });

  it('handles paused and hiatus statuses', () => {
    const pausedEv = makeEvent({ frequency: 'Weekly', frequencyNotes: 'On hold' });
    assert.equal(isEventActiveOnDate(pausedEv, jan2Fri), false);
  });

  it('matches only event.dayOfWeek when split event has multi-day text in frequency', () => {
    const splitSat = makeEvent({ frequency: 'Weekly, Sat & Sun', dayOfWeek: 'Sat' });
    assert.equal(isEventActiveOnDate(splitSat, jan3Sat), true);
    assert.equal(isEventActiveOnDate(splitSat, jan4Sun), false);
  });
});

describe('expandEventSchedules', () => {
  it('splits FOCO0024-style day-mapped schedules into separate clean events', () => {
    const karaoke = makeEvent({
      id: 'FOCO0024',
      title: 'Weekly Karaoke Night',
      venue: 'R Bar and Lounge',
      venueUrl: 'rbar.com',
      organizerUrl: 'instagram.com/rbar',
      url1: 'rbar.com/karaoke',
      url1Notes: 'See events calendar',
      dayOfWeek: 'Mon, Wed, Sat',
      startTime: '7p (Mon) / 8p (Wed, Sat)',
      endTime: '10p (Mon) / 11p (Wed, Sat)',
      frequency: 'Weekly',
    });
    const expanded = expandEventSchedules(karaoke);
    assert.equal(expanded.length, 3);
    assert.deepEqual(
      expanded.map((e) => ({
        id: e.id,
        dayOfWeek: e.dayOfWeek,
        startTime: e.startTime,
        endTime: e.endTime,
        venueUrl: e.venueUrl,
        organizerUrl: e.organizerUrl,
        url1: e.url1,
        url1Notes: e.url1Notes,
      })),
      [
        {
          id: 'FOCO0024-mon',
          dayOfWeek: 'Mon',
          startTime: '7p',
          endTime: '10p',
          venueUrl: 'rbar.com',
          organizerUrl: 'instagram.com/rbar',
          url1: 'rbar.com/karaoke',
          url1Notes: 'See events calendar',
        },
        {
          id: 'FOCO0024-wed',
          dayOfWeek: 'Wed',
          startTime: '8p',
          endTime: '11p',
          venueUrl: 'rbar.com',
          organizerUrl: 'instagram.com/rbar',
          url1: 'rbar.com/karaoke',
          url1Notes: 'See events calendar',
        },
        {
          id: 'FOCO0024-sat',
          dayOfWeek: 'Sat',
          startTime: '8p',
          endTime: '11p',
          venueUrl: 'rbar.com',
          organizerUrl: 'instagram.com/rbar',
          url1: 'rbar.com/karaoke',
          url1Notes: 'See events calendar',
        },
      ]
    );
  });

  it('supports comma-separated, colon-prefixed, and day-range schedules', () => {
    const commaEv = makeEvent({
      id: 'E1',
      dayOfWeek: 'Mon, Wed, Sat',
      startTime: '7p (Mon), 8p (Wed & Sat)',
      endTime: '',
    });
    const commaExpanded = expandEventSchedules(commaEv);
    assert.equal(commaExpanded.length, 3);
    assert.equal(commaExpanded[0].startTime, '7p');
    assert.equal(commaExpanded[1].startTime, '8p');
    assert.equal(commaExpanded[2].startTime, '8p');
    assert.equal(commaExpanded[0].endTime, '');
    const colonEv = makeEvent({
      id: 'E2',
      dayOfWeek: 'Tue, Thu',
      startTime: 'Tue: 6p / Thu: 7:30p',
      endTime: '9p',
    });
    const colonExpanded = expandEventSchedules(colonEv);
    assert.deepEqual(
      colonExpanded.map((e) => [e.dayOfWeek, e.startTime, e.endTime]),
      [
        ['Tue', '6p', '9p'],
        ['Thu', '7:30p', '9p'],
      ]
    );
    const rangeEv = makeEvent({
      id: 'E3',
      dayOfWeek: 'Mon-Wed',
      startTime: '5p (Mon-Tue) / 6p (Wed)',
      endTime: '7p (Mon-Tue) / 8p (Wed)',
    });
    const rangeExpanded = expandEventSchedules(rangeEv);
    assert.deepEqual(
      rangeExpanded.map((e) => [e.dayOfWeek, e.startTime, e.endTime]),
      [
        ['Mon', '5p', '7p'],
        ['Tue', '5p', '7p'],
        ['Wed', '6p', '8p'],
      ]
    );
  });

  it('supports parallel unlabeled times and same-day multiple slots', () => {
    const parallelEv = makeEvent({
      id: 'E4',
      dayOfWeek: 'Tue, Thu',
      startTime: '6p / 7p',
      endTime: '8p / 9p',
    });
    assert.deepEqual(
      expandEventSchedules(parallelEv).map((e) => [e.id, e.dayOfWeek, e.startTime, e.endTime]),
      [
        ['E4-tue', 'Tue', '6p', '8p'],
        ['E4-thu', 'Thu', '7p', '9p'],
      ]
    );
    const sameDayEv = makeEvent({
      id: 'E5',
      dayOfWeek: 'Sat',
      startTime: '10a / 2p',
      endTime: '12p / 4p',
    });
    assert.deepEqual(
      expandEventSchedules(sameDayEv).map((e) => [e.id, e.dayOfWeek, e.startTime, e.endTime]),
      [
        ['E5-sat-1', 'Sat', '10a', '12p'],
        ['E5-sat-2', 'Sat', '2p', '4p'],
      ]
    );
  });

  it('keeps single-time multi-day events unsplit', () => {
    const sameTimeMultiDay = makeEvent({
      id: 'FOCO0020',
      dayOfWeek: 'Tue, Thu',
      startTime: '6p',
      endTime: '9p',
    });
    const result = expandEventSchedules(sameTimeMultiDay);
    assert.equal(result.length, 1);
    assert.equal(result[0].dayOfWeek, 'Tue, Thu');
    assert.equal(result[0].startTime, '6p');
    assert.equal(result[0].endTime, '9p');
  });
});

describe('isMonthActive seasonal multi-ranges and exclusions', () => {
  it('respects single ranges, multi-season ranges (Sep-Nov & Feb-Apr), exclusions, and even/odd months', () => {
    assert.equal(isMonthActive('May-Sep', new Date(2026, 5, 1)), true);
    assert.equal(isMonthActive('May-Sep', new Date(2026, 0, 1)), false);
    assert.equal(isMonthActive('Sep–Nov Only', new Date(2026, 9, 15)), true);
    assert.equal(isMonthActive('Sep–Nov Only', new Date(2026, 0, 15)), false);

    assert.equal(isMonthActive('Sep–Nov & Feb–Apr Only', new Date(2026, 9, 15)), true);
    assert.equal(isMonthActive('Sep–Nov & Feb–Apr Only', new Date(2026, 2, 15)), true);
    assert.equal(isMonthActive('Sep–Nov & Feb–Apr Only', new Date(2026, 0, 15)), false);
    assert.equal(isMonthActive('Sep–Nov & Feb–Apr Only', new Date(2026, 6, 15)), false);

    assert.equal(isMonthActive('Except July and August', new Date(2026, 6, 1)), false);
    assert.equal(isMonthActive('Except July and August', new Date(2026, 5, 1)), true);
    assert.equal(isMonthActive('Every other month', new Date(2026, 0, 1)), false);
    assert.equal(isMonthActive('Every other month', new Date(2026, 1, 1)), true);
    assert.equal(isMonthActive('Odd Months Only', new Date(2026, 0, 1)), true);
    assert.equal(isMonthActive('Odd Months Only', new Date(2026, 1, 1)), false);
  });
});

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
    assert.deepEqual(
      dec1Res.currentList.map((e) => e.title),
      ['Community Potluck']
    );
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
      dec12Sat,
      dec13Sun,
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
    assert.deepEqual(
      age21Plus.currentList.map((e) => e.title),
      ['Brewery Trivia']
    );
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
    assert.deepEqual(
      searchByAge.currentList.map((e) => e.title),
      ['Brewery Trivia']
    );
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
});

describe('price parsing: ranges, sliding scale, lower tiers, Pay What You Can and USD in COP', () => {
  it('treats Pay What You Can as free/donation and does not parse $7 USD as 7k COP', () => {
    assert.equal(isFreeOrDonation('Pay What You Can'), true);
    assert.equal(parseEventPrice('Pay What You Can', 'USD'), 0);
    assert.equal(parseEventPrice('$7 USD', 'COP'), null);
    assert.equal(parseEventPrice('$7 USD', 'USD'), 7);
    assert.equal(parseEventPrice('30k COP', 'COP'), 30);
    assert.equal(parseEventPrice('25k-40k COP', 'COP'), 25);
    assert.equal(parseEventPrice('25-30k COP', 'COP'), 25);
  });

  it('picks the lowest general-admission price while keeping member/student discounts separate', () => {
    assert.equal(parseEventPrice('17k COP (7k COP before 7:30p)', 'COP'), 7);
    assert.equal(parseEventPrice('18k COP (13k COP Social Only)', 'COP'), 13);
    assert.equal(parseEventPrice('22k COP (18k COP Social Only)', 'COP'), 18);
    assert.equal(parseEventPrice('35k COP (40k COP without LiLO sticker)', 'COP'), 35);
    assert.equal(parseEventPrice('20k COP (Free for Members)', 'COP'), 20);
    assert.equal(parseEventPrice('$8 ($4 Students)', 'USD'), 8);
    assert.equal(parseEventPrice('$10-$20 Sliding Scale', 'USD'), 10);
    assert.equal(parseEventPrice('$12.75-$15.50', 'USD'), 12.75);
    assert.equal(parseEventPrice('$15 ($10 early)', 'USD'), 10);
    assert.equal(parseEventPrice('Price not confirmed', 'COP'), null);
  });
});

describe('getEffectivePriceConfig & formatPriceReadout', () => {
  it('caps maxPrice to the most expensive event on the list and updates step and midLabel', () => {
    const usdEffective = getEffectivePriceConfig(DEFAULT_USD_PRICE_CONFIG, [
      { parsedPrice: 0 },
      { parsedPrice: 10 },
      { parsedPrice: 20 },
    ]);
    assert.equal(usdEffective.maxPrice, 20);
    assert.equal(usdEffective.step, 5);
    assert.equal(usdEffective.midLabel, '$10');
    assert.equal(formatPriceReadout(20, usdEffective), 'Any price');
    assert.equal(formatPriceReadout(10, usdEffective), 'Under $10');

    const copConfig = CITIES['medellin-colombia'].priceConfig!;
    const copEffective = getEffectivePriceConfig(copConfig, [
      { parsedPrice: 0 },
      { parsedPrice: 35 },
      { parsedPrice: 60 },
    ]);
    assert.equal(copEffective.maxPrice, 60);
    assert.equal(copEffective.step, 5);
    assert.equal(copEffective.midLabel, '30k');
  });

  it('adjusts step to 1 when the highest price is not divisible by default step or is small', () => {
    const oddMax = getEffectivePriceConfig(DEFAULT_USD_PRICE_CONFIG, [
      { parsedPrice: 0 },
      { parsedPrice: 18 },
    ]);
    assert.equal(oddMax.maxPrice, 18);
    assert.equal(oddMax.step, 1);
    assert.equal(oddMax.midLabel, '$9');

    const smallMax = getEffectivePriceConfig(DEFAULT_USD_PRICE_CONFIG, [
      { parsedPrice: 5 },
    ]);
    assert.equal(smallMax.maxPrice, 5);
    assert.equal(smallMax.step, 1);
    assert.equal(smallMax.midLabel, '$3');
  });

  it('never exceeds baseConfig maxPrice or highest decimal price, and handles all-free lists', () => {
    const aboveBase = getEffectivePriceConfig(DEFAULT_USD_PRICE_CONFIG, [
      { parsedPrice: 75 },
    ]);
    assert.equal(aboveBase.maxPrice, 50);

    const decimalMax = getEffectivePriceConfig(DEFAULT_USD_PRICE_CONFIG, [
      { parsedPrice: 15.5 },
    ]);
    assert.equal(decimalMax.maxPrice, 15);
    assert.equal(decimalMax.maxPrice <= 15.5, true);

    const allFree = getEffectivePriceConfig(DEFAULT_USD_PRICE_CONFIG, [
      { parsedPrice: 0 },
      { parsedPrice: null },
    ]);
    assert.equal(allFree.maxPrice, 0);
    assert.equal(formatPriceReadout(0, allFree), 'Free / donation');

    const maxEqualsUnder = getEffectivePriceConfig(DEFAULT_USD_PRICE_CONFIG, [
      { parsedPrice: 10 },
    ]);
    assert.equal(formatPriceReadout(10, maxEqualsUnder), 'Any price');
  });
});

describe('ensureExternalUrl protocol hardening', () => {
  it('blocks dangerous, obfuscated, and unsupported schemes while preserving valid URLs and Google Maps query hashes', () => {
    assert.equal(ensureExternalUrl('javascript:alert(1)'), '');
    assert.equal(ensureExternalUrl('java\tscript:alert(1)'), '');
    assert.equal(ensureExternalUrl('\u0000javascript:alert(1)'), '');
    assert.equal(ensureExternalUrl('data:text/html,<script>alert(1)</script>'), '');
    assert.equal(ensureExternalUrl('vbscript:msgbox(1)'), '');
    assert.equal(ensureExternalUrl('file:///etc/passwd'), '');
    assert.equal(ensureExternalUrl('ftp://example.com/file'), '');
    assert.equal(ensureExternalUrl('http:evil.com'), '');
    assert.equal(ensureExternalUrl('///evil.com'), '');
    assert.equal(ensureExternalUrl('TBD'), '');

    assert.equal(ensureExternalUrl('maxlinebrewing.com/events?tab=1'), 'https://maxlinebrewing.com/events?tab=1');
    assert.equal(ensureExternalUrl('example.com:8080/events'), 'https://example.com:8080/events');
    assert.equal(ensureExternalUrl('//example.com/events?img_index=3'), 'https://example.com/events?img_index=3');
    assert.equal(ensureExternalUrl('https://example.com/path'), 'https://example.com/path');
    assert.equal(ensureExternalUrl('blooddancecompany.com/#calendario'), 'https://blooddancecompany.com/#calendario');
    assert.equal(
      ensureExternalUrl('maps.google.com/?q=I.E.+Marco+Fidel+Suarez+Sede+Cuarta+Brigada%2C+Cra+70+#49-70%2C+Medellin'),
      'https://maps.google.com/?q=I.E.+Marco+Fidel+Suarez+Sede+Cuarta+Brigada%2C+Cra+70+%2349-70%2C+Medellin'
    );
    assert.equal(ensureExternalUrl('mailto:info@venue.com'), 'mailto:info@venue.com');
    assert.equal(ensureExternalUrl('tel:+19705551234'), 'tel:+19705551234');
  });
});