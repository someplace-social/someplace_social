import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { CITIES } from '../lib/cities';
import {
  formatIsoDateAttribute,
  getLastUpdatedFromEvents,
  parseLastUpdatedDate,
} from './date-utils';
import {
  buildEventInviteText,
  buildProveItSources,
  buildScheduleLine,
  getCertainNextEventOccurrence,
  getEventDisplayDetails,
  getNextEventOccurrence,
  groupEventsForDirectory,
} from './event-helpers';
import {
  buildEventItemListJsonLd,
  buildEventJsonLd,
  getEventsMatchingFilterState,
  parseAddressFromMapUrl,
} from './event-seo';
import { createEmptyFilterState } from './filter-url-utils';
import { hasCertainOccurrenceSchedule } from './recurrence-utils';
import { ensureExternalUrl } from './url-utils';
import { makeEvent } from './test-fixtures';

describe('next occurrence, invite text, and JSON-LD', () => {
  it('finds next occurrence beyond 7 days for monthly events, date-recurring events, Irregular Next events, and omits stale/paused events', () => {
    const monthlyEv = makeEvent({
      frequency: 'Monthly',
      frequencyNotes: '1st Fri',
      dayOfWeek: 'Fri',
    });
    const occ = getNextEventOccurrence(monthlyEv, 'America/Bogota', 90, new Date('2026-01-10T15:00:00Z'));
    assert.ok(occ);
    assert.equal(occ.date.getMonth(), 1);
    assert.equal(occ.date.getDate(), 6);
    assert.equal(occ.label.startsWith('Next: '), true);

    const potluckEv = makeEvent({
      dayOfWeek: 'Varies',
      frequency: 'Monthly, 1st',
    });
    const potluckOcc = getNextEventOccurrence(potluckEv, 'America/Denver', 90, new Date('2026-01-10T15:00:00Z'));
    assert.ok(potluckOcc);
    assert.equal(potluckOcc.date.getMonth(), 1);
    assert.equal(potluckOcc.date.getDate(), 1);

    const irregularNextEv = makeEvent({
      id: 'MDE0231',
      dayOfWeek: 'Varies',
      frequency: 'Monthly',
      frequencyNotes: 'Irregular — Next: 2026-12-12',
    });
    const irrOcc = getNextEventOccurrence(irregularNextEv, 'America/Bogota', 90, new Date('2026-11-28T15:00:00Z'));
    assert.ok(irrOcc);
    assert.equal(irrOcc.date.getMonth(), 11);
    assert.equal(irrOcc.date.getDate(), 12);
    assert.equal(
      getNextEventOccurrence(irregularNextEv, 'America/Bogota', 90, new Date('2026-12-15T15:00:00Z')),
      null
    );

    const pausedEv = makeEvent({ frequency: 'Weekly', frequencyNotes: 'Paused' });
    assert.equal(
      getNextEventOccurrence(pausedEv, 'America/Bogota', 90, new Date('2026-01-10T15:00:00Z')),
      null
    );
  });

  it('builds formatted schedule lines using frequency text for Varies and date-of-month rows and omits Anchor metadata', () => {
    const potluck = makeEvent({
      title: 'Community Potluck',
      dayOfWeek: 'Varies',
      frequency: 'Monthly, 1st',
      startTime: '5:00 PM',
      endTime: '7:00 PM',
    });
    assert.equal(buildScheduleLine(potluck), 'Monthly, 1st · 5p – 7p');

    const midMonth = makeEvent({
      title: 'Mid-Month Social',
      dayOfWeek: 'Varies',
      frequency: 'Monthly, 15th',
      startTime: '6:00 PM',
      endTime: '',
    });
    assert.equal(buildScheduleLine(midMonth), 'Monthly, 15th · 6p');

    const lastDay = makeEvent({
      title: 'End of Month Mixer',
      dayOfWeek: 'Varies',
      frequency: 'Monthly, Last day',
      startTime: '',
      endTime: '',
    });
    assert.equal(buildScheduleLine(lastDay), 'Monthly, Last day');

    const anchoredBiWeekly = makeEvent({
      title: 'Silent Book Club',
      dayOfWeek: 'Fri',
      frequency: 'Bi-weekly',
      frequencyNotes: 'Anchor: 2026-01-02',
      startTime: '7:00 PM',
      endTime: '9:00 PM',
    });
    assert.equal(buildScheduleLine(anchoredBiWeekly), 'Fri (Bi-weekly) · 7p – 9p');
  });

  it('builds formatted invite text skipping missing fields cleanly', () => {
    const fullEv = makeEvent({
      id: '14',
      title: 'Verb & Vibe Game Nite',
      dayOfWeek: 'Fri',
      startTime: '7:00 PM',
      endTime: '9:30 PM',
      venue: 'Café Revolución',
      area: 'Laureles',
      price: 'Free',
    });
    assert.equal(
      buildEventInviteText(fullEv, 'medellin-colombia'),
      'Verb & Vibe Game Nite\nFri · 7p – 9:30p\nCafé Revolución (Laureles) · Free\nhttps://www.someplacesocial.org/medellin-colombia/events/verb-vibe-game-nite-14'
    );
    const sparseEv = makeEvent({
      id: '2',
      title: 'Mystery Gathering',
      dayOfWeek: '',
      frequency: '',
      startTime: '',
      endTime: '',
      venue: '',
      location: '',
      area: '',
      price: '',
    });
    assert.equal(
      buildEventInviteText(sparseEv, 'fort-collins-colorado'),
      'Mystery Gathering\nhttps://www.someplacesocial.org/fort-collins-colorado/events/mystery-gathering-2'
    );
  });

  it('builds valid schema.org/Event JSON-LD including image, addressCountry, explicit USD in Medellin, venue, organizer, and registration URLs', () => {
    const ev = makeEvent({
      id: '14',
      title: 'Salsa Night',
      venue: 'Son Havana',
      venueUrl: 'sonhavana.com',
      organization: 'Medellín Salsa Collective',
      organizerUrl: 'instagram.com/medellinsalsa',
      registrationUrl: 'eventbrite.com/e/salsa-14',
      location: 'Cra 73 #44-56',
      price: 'Free',
      startTime: '8:00 PM',
      endTime: '11:00 PM',
    });
    const canonicalUrl =
      'https://www.someplacesocial.org/medellin-colombia/events/salsa-night-14';
    const occ = getCertainNextEventOccurrence(ev, 'America/Bogota', 90, new Date('2026-01-02T15:00:00Z'));
    const ld = buildEventJsonLd(
      ev,
      CITIES['medellin-colombia'],
      canonicalUrl,
      occ
    ) as Record<string, unknown>;
    assert.ok(ld);
    assert.equal(ld['@type'], 'Event');
    assert.equal(ld['image'], `${canonicalUrl}/opengraph-image`);
    assert.equal(ld['eventAttendanceMode'], 'https://schema.org/OfflineEventAttendanceMode');
    assert.equal(String(ld['startDate']).startsWith('2026-01-02T20:00:00'), true);
    const location = ld['location'] as Record<string, unknown>;
    assert.equal(location['url'], 'https://sonhavana.com');
    assert.equal((location['address'] as Record<string, unknown>)['addressCountry'], 'CO');
    assert.equal(
      (ld['organizer'] as Record<string, unknown>)['url'],
      'https://instagram.com/medellinsalsa'
    );
    assert.equal(
      (ld['offers'] as Record<string, unknown>)['url'],
      'https://eventbrite.com/e/salsa-14'
    );

    const usdInMedellin = makeEvent({
      id: 'MDE0155',
      title: 'Bilingual Conversation Club',
      dayOfWeek: 'Wed',
      price: '$7 USD',
    });
    const usdOcc = getCertainNextEventOccurrence(usdInMedellin, 'America/Bogota', 90, new Date('2026-01-07T15:00:00Z'));
    const usdLd = buildEventJsonLd(
      usdInMedellin,
      CITIES['medellin-colombia'],
      'https://www.someplacesocial.org/medellin-colombia/events/bilingual-conversation-club-mde0155',
      usdOcc
    ) as Record<string, unknown>;
    const usdOffers = usdLd['offers'] as Record<string, unknown>;
    assert.equal(usdOffers['price'], 7);
    assert.equal(usdOffers['priceCurrency'], 'USD');

    const focoOcc = getCertainNextEventOccurrence(ev, 'America/Denver', 90, new Date('2026-01-02T15:00:00Z'));
    const focoLd = buildEventJsonLd(
      ev,
      CITIES['fort-collins-colorado'],
      'https://www.someplacesocial.org/fort-collins-colorado/events/salsa-night-14',
      focoOcc
    ) as Record<string, unknown>;
    const focoAddress = (focoLd['location'] as Record<string, unknown>)['address'] as Record<string, unknown>;
    assert.equal(focoAddress['addressCountry'], 'US');
  });

  it('only emits Event JSON-LD and next badge when next occurrence is certain (omitting bare Monthly and bare Bi-weekly)', () => {
    const now = new Date('2026-01-02T15:00:00Z');
    const canonical = 'https://www.someplacesocial.org/fort-collins-colorado/events/test-1';

    const bareBiWeekly = makeEvent({ frequency: 'Bi-weekly', frequencyNotes: '', dayOfWeek: 'Fri' });
    assert.equal(hasCertainOccurrenceSchedule(bareBiWeekly), false);
    assert.equal(getCertainNextEventOccurrence(bareBiWeekly, 'America/Denver', 90, now), null);
    assert.equal(
      buildEventJsonLd(
        bareBiWeekly,
        CITIES['fort-collins-colorado'],
        canonical,
        getNextEventOccurrence(bareBiWeekly, 'America/Denver', 90, now)
      ),
      null
    );

    const bareMonthly = makeEvent({ frequency: 'Monthly', frequencyNotes: '', dayOfWeek: 'Fri' });
    assert.equal(hasCertainOccurrenceSchedule(bareMonthly), false);
    assert.equal(getCertainNextEventOccurrence(bareMonthly, 'America/Denver', 90, now), null);

    const bareBiMonthly = makeEvent({ frequency: 'Bi-monthly', frequencyNotes: '', dayOfWeek: 'Fri' });
    assert.equal(hasCertainOccurrenceSchedule(bareBiMonthly), false);
    assert.equal(getCertainNextEventOccurrence(bareBiMonthly, 'America/Denver', 90, now), null);

    const anchoredBiWeekly = makeEvent({
      frequency: 'Bi-weekly',
      frequencyNotes: 'Anchor: 2026-01-02',
      dayOfWeek: 'Fri',
    });
    assert.equal(hasCertainOccurrenceSchedule(anchoredBiWeekly), true);
    const anchoredOcc = getCertainNextEventOccurrence(anchoredBiWeekly, 'America/Denver', 90, now);
    assert.ok(anchoredOcc);
    const anchoredLd = buildEventJsonLd(
      anchoredBiWeekly,
      CITIES['fort-collins-colorado'],
      canonical,
      anchoredOcc
    );
    assert.ok(anchoredLd);

    const ordinalMonthly = makeEvent({
      frequency: 'Monthly, 1st & 3rd Tue',
      dayOfWeek: 'Tue',
    });
    assert.equal(hasCertainOccurrenceSchedule(ordinalMonthly), true);
    assert.ok(getCertainNextEventOccurrence(ordinalMonthly, 'America/Denver', 90, now));

    const irregularNext = makeEvent({
      dayOfWeek: 'Varies',
      frequency: 'Monthly',
      frequencyNotes: 'Irregular — Next: 2026-02-14',
      startTime: 'Varies',
      endTime: '',
    });
    assert.equal(hasCertainOccurrenceSchedule(irregularNext), true);
    const irrOcc = getCertainNextEventOccurrence(irregularNext, 'America/Denver', 90, now);
    assert.ok(irrOcc);
    const irrLd = buildEventJsonLd(
      irregularNext,
      CITIES['fort-collins-colorado'],
      canonical,
      irrOcc
    ) as Record<string, unknown>;
    assert.equal(irrLd['startDate'], '2026-02-14');
    assert.equal(irrLd['endDate'], undefined);
  });

  it('parses street addresses and postal codes from Map link queries for JSON-LD PostalAddress', () => {
    const foco = CITIES['fort-collins-colorado'];
    assert.deepEqual(
      parseAddressFromMapUrl(
        'https://www.google.com/maps/search/?api=1&query=Maxline+Brewing%2C+2724+McClelland+Dr%2C+Fort+Collins%2C+CO+80525',
        'Maxline Brewing',
        foco
      ),
      { streetAddress: '2724 McClelland Dr', postalCode: '80525' }
    );

    const medellin = CITIES['medellin-colombia'];
    assert.deepEqual(
      parseAddressFromMapUrl(
        'maps.google.com/?q=I.E.+Marco+Fidel+Suarez+Sede+Cuarta+Brigada%2C+Cra+70+#49-70%2C+Medellin',
        'I.E. Marco Fidel Suarez',
        medellin
      ),
      { streetAddress: 'Cra 70 #49-70' }
    );

    assert.deepEqual(
      parseAddressFromMapUrl(
        'https://www.google.com/maps/place/123+Oak+St,+Fort+Collins,+CO/@40.58,-105.08,17z',
        'Oak Taproom',
        foco
      ),
      { streetAddress: '123 Oak St' }
    );

    assert.equal(parseAddressFromMapUrl('https://maps.app.goo.gl/abc123', 'Venue', foco), null);
    assert.equal(
      parseAddressFromMapUrl('https://maps.google.com/?q=40.5853,-105.0844', 'Venue', foco),
      null
    );

    const evWithMap = makeEvent({
      id: 'FOCO10',
      title: 'Brewery Trivia',
      venue: 'Maxline Brewing',
      location: '',
      map: 'https://www.google.com/maps/search/?api=1&query=Maxline+Brewing%2C+2724+McClelland+Dr%2C+Fort+Collins%2C+CO+80525',
    });
    const occ = getCertainNextEventOccurrence(evWithMap, 'America/Denver', 90, new Date('2026-01-02T15:00:00Z'));
    const ld = buildEventJsonLd(
      evWithMap,
      foco,
      'https://www.someplacesocial.org/fort-collins-colorado/events/brewery-trivia-foco10',
      occ
    ) as Record<string, unknown>;
    const address = (ld['location'] as Record<string, unknown>)['address'] as Record<string, unknown>;
    assert.equal(address['streetAddress'], '2724 McClelland Dr');
    assert.equal(address['postalCode'], '80525');
  });
});

describe('last updated date parsing & directory grouping', () => {
  it('parses sheet verification dates cleanly into UTC dates and ISO YYYY-MM-DD attributes', () => {
    assert.equal(formatIsoDateAttribute('Nov 8, 2026'), '2026-11-08');
    assert.equal(formatIsoDateAttribute('November 8, 2026'), '2026-11-08');
    assert.equal(formatIsoDateAttribute('2026-11-08'), '2026-11-08');
    assert.equal(formatIsoDateAttribute('2026-11-08 04:30:00'), '2026-11-08');
    assert.equal(formatIsoDateAttribute('11/8/2026'), '2026-11-08');
    assert.equal(formatIsoDateAttribute('Date(2026, 10, 8)'), '2026-11-08');
    assert.equal(formatIsoDateAttribute('8 Nov 2026'), '2026-11-08');
    assert.equal(parseLastUpdatedDate('Feb 30, 2026'), null);
    assert.equal(parseLastUpdatedDate('Recently'), null);
    assert.equal(parseLastUpdatedDate(''), null);
    assert.equal(parseLastUpdatedDate(null), null);
  });

  it('computes the newest Last Verified date across city rows and returns null when none exist', () => {
    const events = [
      makeEvent({ id: '1', lastVerified: '2026-11-02' }),
      makeEvent({ id: '2', lastVerified: '' }),
      makeEvent({ id: '3', lastVerified: '11/28/2026' }),
      makeEvent({ id: '4', lastVerified: 'Date(2026, 10, 15)' }),
      makeEvent({ id: '5', lastVerified: 'Nov 20, 2026' }),
      makeEvent({ id: '6', lastVerified: 'invalid' }),
    ];
    assert.equal(getLastUpdatedFromEvents(events), 'Nov 28, 2026');
    assert.equal(
      getLastUpdatedFromEvents([
        makeEvent({ id: '1', lastVerified: '' }),
        makeEvent({ id: '2', lastVerified: 'not a date' }),
      ]),
      null
    );
    assert.equal(getLastUpdatedFromEvents([]), null);
  });

  it('groups daily, weekly, multi-day, monthly, and date-recurring events chronologically into directory buckets', () => {
    const events = [
      makeEvent({ id: '1', title: 'Late Trivia', dayOfWeek: 'Fri', startTime: '8:00 PM' }),
      makeEvent({ id: '2', title: 'Morning Run', dayOfWeek: 'Fri', startTime: '7:00 AM' }),
      makeEvent({ id: '3', title: 'Daily Coffee Club', dayOfWeek: 'Daily', startTime: '9:00 AM' }),
      makeEvent({ id: '4', title: 'Midweek Games', dayOfWeek: 'Tue, Thu', startTime: '6:00 PM' }),
      makeEvent({ id: '5', title: 'Seasonal Walk', dayOfWeek: '', frequency: 'Seasonal' }),
      makeEvent({ id: '6', title: 'Weekend Market', dayOfWeek: 'Sat & Sun', startTime: '10:00 AM' }),
      makeEvent({ id: '7', title: 'Community Potluck', dayOfWeek: 'Varies', frequency: 'Monthly, 1st', startTime: '5:00 PM' }),
    ];

    const groups = groupEventsForDirectory(events);
    assert.deepEqual(
      groups.map((g) => ({
        key: g.key,
        titles: g.events.map((e) => e.title),
      })),
      [
        { key: 'daily', titles: ['Daily Coffee Club'] },
        { key: 'tue', titles: ['Midweek Games'] },
        { key: 'thu', titles: ['Midweek Games'] },
        { key: 'fri', titles: ['Morning Run', 'Late Trivia'] },
        { key: 'sat', titles: ['Weekend Market'] },
        { key: 'sun', titles: ['Weekend Market'] },
        { key: 'other', titles: ['Community Potluck', 'Seasonal Walk'] },
      ]
    );
  });
});

describe('getEventDisplayDetails & URL normalization', () => {
  it('prepends https:// across short-form Organizer, Venue, Registration, Map, and URL1 while preserving query strings', () => {
    const linked = getEventDisplayDetails(
      makeEvent({
        venue: 'Maxline Brewing',
        venueUrl: 'maxlinebrewing.com',
        organization: 'Hosted by Geeks Who Drink',
        organizerUrl: 'instagram.com/geekswhodrink',
        preRegistration: 'Registration required.',
        registrationUrl: 'geekswhodrink.com/register?city=foco',
        map: 'maps.app.goo.gl/abc123',
        url1: 'instagram.com/p/DfV0gzJjq-e/?img_index=2',
      }),
      'Fort Collins'
    );
    assert.equal(linked.displayVenue, 'Maxline Brewing');
    assert.equal(linked.venueUrl, 'https://maxlinebrewing.com');
    assert.equal(linked.organizerName, 'Geeks Who Drink');
    assert.equal(linked.organizerUrl, 'https://instagram.com/geekswhodrink');
    assert.equal(linked.showOrganizer, true);
    assert.equal(linked.preRegistrationText, 'Registration required.');
    assert.equal(linked.registrationUrl, 'https://geekswhodrink.com/register?city=foco');
    assert.equal(linked.mapsHref, 'https://maps.app.goo.gl/abc123');
    assert.equal(linked.moreDetailsUrl, 'https://instagram.com/p/DfV0gzJjq-e/?img_index=2');
    assert.equal(linked.needsSignupIcon, true);

    const blankAndUnsafe = getEventDisplayDetails(
      makeEvent({
        venue: 'City Park',
        venueUrl: 'javascript:alert(1)',
        organization: '',
        organizerUrl: '',
        preRegistration: 'Drop-in (no RSVP needed)',
        registrationUrl: '',
        url1: '',
      }),
      'Fort Collins'
    );
    assert.equal(blankAndUnsafe.venueUrl, '');
    assert.equal(blankAndUnsafe.showOrganizer, false);
    assert.equal(blankAndUnsafe.registrationUrl, '');
    assert.equal(blankAndUnsafe.moreDetailsUrl, '');
    assert.equal(blankAndUnsafe.needsSignupIcon, false);
    assert.equal(ensureExternalUrl('//example.com/events?img_index=3'), 'https://example.com/events?img_index=3');
    assert.equal(ensureExternalUrl('x'), '');
  });
});

describe('buildProveItSources', () => {
  it('builds Listed at + Also, at entries with https:// hrefs, query strings intact, and notes', () => {
    const both = buildProveItSources({
      url1: 'maxlinebrewing.com/whats-happening',
      url1Notes: 'Click on the "Community Events" tab',
      url2: 'instagram.com/p/DfV0gzJjq-e/?img_index=2',
      url2Notes: 'Check slide 2 for times',
    });
    assert.deepEqual(both, [
      {
        prefix: 'Listed at ',
        url: 'maxlinebrewing.com/whats-happening',
        href: 'https://maxlinebrewing.com/whats-happening',
        notes: 'Click on the "Community Events" tab',
      },
      {
        prefix: 'Also, at ',
        url: 'instagram.com/p/DfV0gzJjq-e/?img_index=2',
        href: 'https://instagram.com/p/DfV0gzJjq-e/?img_index=2',
        notes: 'Check slide 2 for times',
      },
    ]);
  });

  it('shows only the first line when URL2 is blank and ignores stray URL2 Notes', () => {
    const firstOnly = buildProveItSources({
      url1: 'comedyfortcollins.com/events/142205?img_index=1',
      url1Notes: 'Click on "Biography" link',
      url2: '',
      url2Notes: 'Ignored note when URL2 is empty',
    });
    assert.deepEqual(firstOnly, [
      {
        prefix: 'Listed at ',
        url: 'comedyfortcollins.com/events/142205?img_index=1',
        href: 'https://comedyfortcollins.com/events/142205?img_index=1',
        notes: 'Click on "Biography" link',
      },
    ]);
  });

  it('returns empty array when both URL1 and URL2 are blank, x, or unsafe', () => {
    assert.deepEqual(
      buildProveItSources({ url1: '', url1Notes: 'orphan', url2: '', url2Notes: '' }),
      []
    );
    assert.deepEqual(
      buildProveItSources({ url1: 'x', url1Notes: '', url2: '  ', url2Notes: '' }),
      []
    );
    assert.deepEqual(
      buildProveItSources({ url1: 'javascript:alert(1)', url1Notes: '', url2: '', url2Notes: '' }),
      []
    );
  });

  it('promotes URL2 to Listed at when URL1 is blank and URL2 is filled', () => {
    const secondOnly = buildProveItSources({
      url1: '',
      url1Notes: '',
      url2: 'instagram.com/p/DfiPohTlspn/?img_index=4',
      url2Notes: 'Carousel slide 4',
    });
    assert.deepEqual(secondOnly, [
      {
        prefix: 'Listed at ',
        url: 'instagram.com/p/DfiPohTlspn/?img_index=4',
        href: 'https://instagram.com/p/DfiPohTlspn/?img_index=4',
        notes: 'Carousel slide 4',
      },
    ]);
  });
});
describe('event ItemList JSON-LD for listing pages', () => {
  it('builds an ItemList with canonical event URLs', () => {
    const events = [
      makeEvent({ id: 'DENV0001', title: 'Trivia Night' }),
      makeEvent({ id: 'DENV0002', title: 'Book Club' }),
    ];
    const ld = buildEventItemListJsonLd(
      events,
      CITIES['denver-colorado']
    ) as Record<string, unknown>;
    assert.ok(ld);
    assert.equal(ld['@type'], 'ItemList');
    assert.equal(ld['numberOfItems'], 2);
    const items = ld['itemListElement'] as Record<string, unknown>[];
    assert.equal(items[0]['position'], 1);
    assert.equal(
      items[0]['item'],
      'https://www.someplacesocial.org/denver-colorado/events/trivia-night-denv0001'
    );
    assert.equal(items[1]['name'], 'Book Club');
    assert.equal(buildEventItemListJsonLd([], CITIES['denver-colorado']), null);
  });

  it('filters events by filter state using the site filter pipeline', () => {
    const trivia = makeEvent({
      id: '1',
      title: 'Trivia',
      activity: 'Trivia',
      activities: ['Trivia'],
    });
    const yoga = makeEvent({
      id: '2',
      title: 'Yoga',
      activity: 'Wellness',
      activities: ['Wellness'],
    });
    const state = { ...createEmptyFilterState(), activities: ['Trivia'] };
    const matched = getEventsMatchingFilterState(
      [trivia, yoga],
      CITIES['denver-colorado'],
      state
    );
    assert.deepEqual(
      matched.map((e) => e.id),
      ['1']
    );
    const all = getEventsMatchingFilterState(
      [trivia, yoga],
      CITIES['denver-colorado'],
      createEmptyFilterState()
    );
    assert.equal(all.length, 2);
  });
});
