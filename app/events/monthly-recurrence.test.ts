import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  isDateRecurringEvent,
  isEventActiveOnDate,
  isMonthActive,
  parseIrregularNextDate,
} from './recurrence-utils';
import { makeEvent } from './test-fixtures';

const jan1Thu = new Date(2026, 0, 1);
const jan2Fri = new Date(2026, 0, 2);
const jan3Sat = new Date(2026, 0, 3);
const jan4Sun = new Date(2026, 0, 4);
const jan7Wed = new Date(2026, 0, 7);
const jan9Fri = new Date(2026, 0, 9);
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
const feb18Wed = new Date(2026, 1, 18);
const feb19Thu = new Date(2026, 1, 19);
const feb20Fri = new Date(2026, 1, 20);
const feb27Fri = new Date(2026, 1, 27);
const feb28Sat = new Date(2026, 1, 28);
const dec6Sun = new Date(2026, 11, 6);
const dec12Sat = new Date(2026, 11, 12);
const dec13Sun = new Date(2026, 11, 13);
const dec19Sat = new Date(2026, 11, 19);

describe('monthly, date-of-month, irregular, and seasonal recurrence', () => {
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