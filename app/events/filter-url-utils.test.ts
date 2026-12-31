import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { CITIES, DEFAULT_USD_PRICE_CONFIG } from '../lib/cities';
import {
  doesRowMatchCity,
  matchPageDescriptionBySlug,
  parsePageDescriptionRows,
} from '../lib/page-descriptions';
import {
  buildFilterSearchParams,
  hasAnySearchParams,
  getSingleFilterLandingHref,
  matchesLandingPreset,
  mergeFilterStates,
  parseFilterQueryParams,
  parseFiltersSpec,
  reconcileFilterValues,
  type FilterLandingPageSummary,
} from './filter-url-utils';

describe('filter URL serialization and Page Descriptions spec parsing', () => {
  it('parses Page Descriptions Filters specs including starter Fort Collins patterns', () => {
    assert.deepEqual(parseFiltersSpec('Price=Free', DEFAULT_USD_PRICE_CONFIG), {
      ages: [],
      activities: [],
      times: [],
      areas: [],
      maxPrice: 0,
      searchQuery: '',
      tab: null,
    });

    assert.deepEqual(parseFiltersSpec('Activity=Trivia', DEFAULT_USD_PRICE_CONFIG), {
      ages: [],
      activities: ['Trivia'],
      times: [],
      areas: [],
      maxPrice: null,
      searchQuery: '',
      tab: null,
    });

    assert.deepEqual(
      parseFiltersSpec('Age=Youth; Price=Free', DEFAULT_USD_PRICE_CONFIG),
      {
        ages: ['Youth'],
        activities: [],
        times: [],
        areas: [],
        maxPrice: 0,
        searchQuery: '',
        tab: null,
      }
    );

    assert.deepEqual(
      parseFiltersSpec(
        'Activity=Trivia,Games; Area=Old Town; Time=Evening',
        DEFAULT_USD_PRICE_CONFIG
      ),
      {
        ages: [],
        activities: ['Trivia', 'Games'],
        times: ['Evening'],
        areas: ['Old Town'],
        maxPrice: null,
        searchQuery: '',
        tab: null,
      }
    );
  });

  it('distinguishes blank-Filters page copy rows (Home|home, main) from curated landing pages', () => {
    const rows = parsePageDescriptionRows([
      ['City', 'Slug', 'Title', 'H1', 'Intro', 'Filters'],
      ['Home', 'home', 'Someplace Social | Regular Things To Do Near You', 'Regular things to do, all in one place.', 'Find weekly stuff to do happening near you.', ''],
      ['Fort Collins', 'main', 'Fort Collins Events & Activities This Week | Someplace Social', 'Fort Collins Events & Activities This Week', 'Regular community events in Fort Collins.'],
      ['Medellin', 'main', 'Medellín Events & Activities This Week | Someplace Social', 'Medellín Community Listings', 'Regular community events in Medellín.', ''],
      ['Fort Collins', 'trivia', 'Trivia Nights in Fort Collins | Someplace Social', 'Trivia Nights in Fort Collins', 'Trivia nights across town.', 'Activity=Trivia'],
    ]);

    assert.equal(rows.length, 4);
    assert.equal(rows[0].isLandingPage, false);
    assert.equal(rows[1].isLandingPage, false);
    assert.equal(rows[2].isLandingPage, false);
    assert.equal(rows[3].isLandingPage, true);

    const focoLanding = rows.filter(
      (r) => r.isLandingPage && doesRowMatchCity(r.city, CITIES['fort-collins-colorado'])
    );
    assert.equal(focoLanding.length, 1);
    assert.equal(focoLanding[0].slug, 'trivia');
    assert.equal(matchPageDescriptionBySlug(rows, 'main'), null);
    assert.equal(matchPageDescriptionBySlug(rows, 'home'), null);
    assert.equal(matchPageDescriptionBySlug(rows, 'trivia')?.h1, 'Trivia Nights in Fort Collins');
  });

  it('round-trips query parameter state for multi-filters, free price, and search text', () => {
    const parsed = parseFilterQueryParams(
      new URLSearchParams('activity=Trivia,Karaoke&price=5&area=Old+Town&age=Adults&time=Night&q=brewery'),
      DEFAULT_USD_PRICE_CONFIG
    );
    assert.deepEqual(parsed, {
      ages: ['Adults'],
      activities: ['Trivia', 'Karaoke'],
      times: ['Night'],
      areas: ['Old Town'],
      maxPrice: 5,
      searchQuery: 'brewery',
      tab: null,
    });

    const built = buildFilterSearchParams(parsed, DEFAULT_USD_PRICE_CONFIG);
    assert.equal(
      built.toString(),
      'activity=Trivia%2CKaraoke&price=5&area=Old+Town&age=Adults&time=Night&q=brewery'
    );

    const freeParsed = parseFilterQueryParams(
      { price: 'free', tab: 'all' },
      CITIES['medellin-colombia'].priceConfig
    );
    assert.equal(freeParsed.maxPrice, 0);
    assert.equal(freeParsed.tab, 'all');

    const zeroPriceParsed = parseFilterQueryParams(
      { price: '0' },
      DEFAULT_USD_PRICE_CONFIG
    );
    assert.equal(zeroPriceParsed.maxPrice, 0);
    assert.equal(
      buildFilterSearchParams(zeroPriceParsed, DEFAULT_USD_PRICE_CONFIG).toString(),
      'price=free'
    );
  });

  it('omits preset filters on landing URLs and detects when user exits the preset', () => {
    const triviaPreset = parseFiltersSpec('Activity=Trivia', DEFAULT_USD_PRICE_CONFIG);

    const cleanOnLanding = buildFilterSearchParams(
      { ...triviaPreset, tab: 'all' },
      DEFAULT_USD_PRICE_CONFIG,
      { defaultTab: 'all', omitPreset: triviaPreset }
    );
    assert.equal(cleanOnLanding.toString(), '');

    const refinedOnLanding = buildFilterSearchParams(
      { ...triviaPreset, areas: ['Old Town'], searchQuery: 'pizza', tab: 'today' },
      DEFAULT_USD_PRICE_CONFIG,
      { defaultTab: 'all', omitPreset: triviaPreset }
    );
    assert.equal(
      refinedOnLanding.toString(),
      'area=Old+Town&q=pizza&tab=today'
    );

    assert.equal(
      matchesLandingPreset(
        { ages: [], activities: ['Trivia'], times: [], areas: ['Old Town'], maxPrice: null },
        triviaPreset
      ),
      true
    );
    assert.equal(
      matchesLandingPreset(
        { ages: [], activities: ['Trivia', 'Karaoke'], times: [], areas: [], maxPrice: null },
        triviaPreset
      ),
      false
    );
    assert.equal(
      matchesLandingPreset(
        { ages: [], activities: [], times: [], areas: [], maxPrice: null },
        triviaPreset
      ),
      false
    );

    const merged = mergeFilterStates(
      triviaPreset,
      parseFilterQueryParams({ area: 'Old Town' }, DEFAULT_USD_PRICE_CONFIG)
    );
    assert.deepEqual(merged.activities, ['Trivia']);
    assert.deepEqual(merged.areas, ['Old Town']);
  });

  it('matches single-dimension curated landing links without falsely matching multi-filter rows', () => {
    const landingPages: FilterLandingPageSummary[] = [
      {
        slug: 'free',
        h1: 'Free Events in Fort Collins',
        filters: parseFiltersSpec('Price=Free', DEFAULT_USD_PRICE_CONFIG),
      },
      {
        slug: 'trivia',
        h1: 'Trivia Nights in Fort Collins',
        filters: parseFiltersSpec('Activity=Trivia', DEFAULT_USD_PRICE_CONFIG),
      },
      {
        slug: 'kids-free',
        h1: 'Free Kids Events in Fort Collins',
        filters: parseFiltersSpec('Age=Youth; Price=Free', DEFAULT_USD_PRICE_CONFIG),
      },
    ];

    assert.equal(
      getSingleFilterLandingHref('fort-collins-colorado', landingPages, 'price', 'free'),
      '/fort-collins-colorado/events/free'
    );
    assert.equal(
      getSingleFilterLandingHref('fort-collins-colorado', landingPages, 'activity', 'trivia'),
      '/fort-collins-colorado/events/trivia'
    );
    assert.equal(
      getSingleFilterLandingHref('fort-collins-colorado', landingPages, 'age', 'Youth'),
      null
    );
  });

  it('reconciles option casing cleanly and detects presence of query parameters', () => {
    assert.deepEqual(
      reconcileFilterValues(['trivia', 'open mic', 'Unknown'], ['Trivia', 'Open Mic', 'Music']),
      ['Trivia', 'Open Mic', 'Unknown']
    );
    assert.equal(hasAnySearchParams(undefined), false);
    assert.equal(hasAnySearchParams({}), false);
    assert.equal(hasAnySearchParams({ tab: 'all' }), true);
    assert.equal(hasAnySearchParams(new URLSearchParams('activity=Trivia')), true);
  });
});

describe('event type URL param', () => {
  it('parses and builds type=one-time / recurring, omits all', () => {
    assert.equal(parseFilterQueryParams(new URLSearchParams('type=one-time')).eventType, 'one-time');
    assert.equal(parseFilterQueryParams(new URLSearchParams('type=recurring')).eventType, 'recurring');
    assert.equal(parseFilterQueryParams(new URLSearchParams('type=bogus')).eventType, 'all');
    const base = parseFilterQueryParams(new URLSearchParams('type=one-time'));
    assert.equal(buildFilterSearchParams(base, DEFAULT_USD_PRICE_CONFIG).get('type'), 'one-time');
    assert.equal(
      buildFilterSearchParams({ ...base, eventType: 'all' }, DEFAULT_USD_PRICE_CONFIG).get('type'),
      null
    );
  });
});
