import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { CITIES, DEFAULT_USD_PRICE_CONFIG } from '../lib/cities';
import {
  formatPriceReadout,
  getEffectivePriceConfig,
  isFreeOrDonation,
  parseEventPrice,
} from './price-utils';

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
    assert.equal(formatPriceReadout(20, usdEffective), 'Up to $20');
    assert.equal(formatPriceReadout(10, usdEffective), 'Up to $10');

    const copConfig = CITIES['medellin-colombia'].priceConfig!;
    const copEffective = getEffectivePriceConfig(copConfig, [
      { parsedPrice: 0 },
      { parsedPrice: 35 },
      { parsedPrice: 60 },
    ]);
    assert.equal(copEffective.maxPrice, 60);
    assert.equal(copEffective.step, 5);
    assert.equal(copEffective.midLabel, '30k');
    assert.equal(formatPriceReadout(60, copEffective), 'Up to 60k');
    assert.equal(formatPriceReadout(20, copEffective), 'Up to 20k');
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
    assert.equal(formatPriceReadout(15, decimalMax), 'Up to $15');

    const allFree = getEffectivePriceConfig(DEFAULT_USD_PRICE_CONFIG, [
      { parsedPrice: 0 },
      { parsedPrice: null },
    ]);
    assert.equal(allFree.maxPrice, 0);
    assert.equal(formatPriceReadout(0, allFree), 'Free / donation');

    const maxEqualsUnder = getEffectivePriceConfig(DEFAULT_USD_PRICE_CONFIG, [
      { parsedPrice: 10 },
    ]);
    assert.equal(formatPriceReadout(10, maxEqualsUnder), 'Up to $10');
  });
});