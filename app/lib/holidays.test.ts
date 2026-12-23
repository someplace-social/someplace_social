import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { activeHoliday } from './holidays';

const d = (year: number, month: number, day: number) =>
  Date.UTC(year, month - 1, day);

describe('activeHoliday US', () => {
  it('shows around Christmas, not a week before', () => {
    assert.equal(activeHoliday('US', d(2026, 12, 23))?.name, 'Christmas');
    assert.equal(activeHoliday('US', d(2026, 12, 25))?.name, 'Christmas');
    assert.equal(activeHoliday('US', d(2026, 12, 26))?.name, 'Christmas');
    assert.equal(activeHoliday('US', d(2026, 12, 18)), null);
    assert.equal(activeHoliday('US', d(2026, 12, 28)), null);
  });

  it('shows New Year window across the year boundary', () => {
    assert.equal(activeHoliday('US', d(2026, 12, 31))?.name, "New Year's Day");
    assert.equal(activeHoliday('US', d(2027, 1, 1))?.name, "New Year's Day");
    assert.equal(activeHoliday('US', d(2027, 1, 2)), null);
  });

  it('computes Thanksgiving and Memorial Day', () => {
    // Thanksgiving 2026: Thu Nov 26, window Wed Nov 25 - Sun Nov 29.
    assert.equal(activeHoliday('US', d(2026, 11, 25))?.name, 'Thanksgiving');
    assert.equal(activeHoliday('US', d(2026, 11, 29))?.name, 'Thanksgiving');
    assert.equal(activeHoliday('US', d(2026, 11, 30)), null);
    // Memorial Day 2027: Mon May 31, window Sat May 29 - Mon May 31.
    assert.equal(activeHoliday('US', d(2027, 5, 29))?.name, 'Memorial Day');
    assert.equal(activeHoliday('US', d(2027, 6, 1)), null);
  });

  it('skips smaller holidays', () => {
    assert.equal(activeHoliday('US', d(2027, 1, 18)), null); // MLK Day
    assert.equal(activeHoliday('US', d(2026, 11, 11)), null); // Veterans Day
  });
});

describe('activeHoliday Colombia', () => {
  it('shows Semana Santa Thursday through Sunday', () => {
    // Easter 2027: Sun Mar 28, so Semana Santa Mar 25-28.
    assert.equal(activeHoliday('CO', d(2027, 3, 25))?.name, 'Semana Santa');
    assert.equal(activeHoliday('CO', d(2027, 3, 28))?.name, 'Semana Santa');
    assert.equal(activeHoliday('CO', d(2027, 3, 24)), null);
    assert.equal(activeHoliday('CO', d(2027, 3, 29)), null);
  });

  it('moves Reyes Magos to Monday', () => {
    // Jan 6, 2027 is a Wednesday, observed Mon Jan 11; window Jan 9-11.
    assert.equal(activeHoliday('CO', d(2027, 1, 11))?.name, 'Reyes Magos');
    assert.equal(activeHoliday('CO', d(2027, 1, 6)), null);
  });

  it('shows Velitas and Navidad, skips US-only dates', () => {
    assert.equal(activeHoliday('CO', d(2026, 12, 7))?.name, 'Día de las Velitas');
    assert.equal(activeHoliday('CO', d(2026, 12, 24))?.name, 'Navidad');
    assert.equal(activeHoliday('CO', d(2026, 7, 4)), null);
    assert.equal(activeHoliday('CO', d(2026, 7, 20))?.name, 'Independencia');
  });
});

describe('activeHoliday unknown country', () => {
  it('returns null', () => {
    assert.equal(activeHoliday(undefined, d(2026, 12, 25)), null);
    assert.equal(activeHoliday('MX', d(2026, 12, 25)), null);
  });
});
