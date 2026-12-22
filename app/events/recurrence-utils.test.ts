import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  extractAnchorDate,
  isEventActiveOnDate,
} from './recurrence-utils';
import { formatRecurrenceText } from './time-utils';
import { makeEvent } from './test-fixtures';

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
const jan30Fri = new Date(2026, 0, 30);
const feb3Tue = new Date(2026, 1, 3);
const feb6Fri = new Date(2026, 1, 6);
const feb10Tue = new Date(2026, 1, 10);
const feb13Fri = new Date(2026, 1, 13);
const feb17Tue = new Date(2026, 1, 17);
const feb27Fri = new Date(2026, 1, 27);
const mar3Tue = new Date(2026, 2, 3);
const mar6Fri = new Date(2026, 2, 6);
const mar13Fri = new Date(2026, 2, 13);
const mar17Tue = new Date(2026, 2, 17);
const mar20Fri = new Date(2026, 2, 20);
const mar31Tue = new Date(2026, 2, 31);

describe('weekly, bi-weekly, anchor, and ordinal recurrence parsing', () => {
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
});
describe('one-time events', () => {
  it('is active only on its exact date', () => {
    const ev = makeEvent({
      frequency: 'One-time',
      dayOfWeek: 'Fri',
      date: '2026-01-09',
    });
    assert.equal(isEventActiveOnDate(ev, jan9Fri), true);
    assert.equal(isEventActiveOnDate(ev, jan2Fri), false);
    assert.equal(isEventActiveOnDate(ev, jan16Fri), false);
    assert.equal(isEventActiveOnDate(ev, jan3Sat), false);
  });

  it('ignores an invalid date and falls back to recurrence rules', () => {
    const ev = makeEvent({
      frequency: 'Weekly',
      dayOfWeek: 'Fri',
      date: '2026-13-40',
    });
    assert.equal(isEventActiveOnDate(ev, jan9Fri), true);
    assert.equal(isEventActiveOnDate(ev, jan3Sat), false);
  });
});
