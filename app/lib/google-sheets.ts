import { unstable_cache } from 'next/cache';
import { CityConfig, CITIES, MAIN_SPREADSHEET_ID } from './cities';
import { normalizeDayOfWeek } from '../events/day-utils';
import { expandEventSchedules } from '../events/schedule-splitter';
import { fetchSheetTabRows, normalizeHeader } from './sheet-parser';

export type Event = {
  id: string;
  title: string;
  venue: string;
  venueUrl: string;
  organization: string;
  organizerUrl: string;
  location: string;
  area: string;
  age: string;
  ages: string[];
  activity: string;
  activities: string[];
  dayOfWeek: string;
  startTime: string;
  endTime: string;
  frequency: string;
  frequencyNotes: string;
  price: string;
  preRegistration: string;
  registrationUrl: string;
  map: string;
  contact: string;
  url1: string;
  url1Notes: string;
  url2: string;
  url2Notes: string;
  about: string;
  notes: string;
  lastVerified: string;
};

const HEADER_ALIASES: Record<string, string[]> = {
  id: ['id'],
  title: ['title', 'eventname', 'name'],
  venue: ['venue', 'place'],
  venueUrl: ['venueurl', 'venuelink', 'placeurl'],
  organization: [
    'organization',
    'organizer',
    'host',
    'hostedby',
    'organizerhost',
    'hostorganization',
  ],
  organizerUrl: [
    'organizerurl',
    'organizationurl',
    'hosturl',
    'organizerlink',
    'organizationlink',
    'hostlink',
  ],
  location: ['location', 'address'],
  area: ['area', 'neighborhood'],
  age: ['age', 'ages', 'agerange', 'agegroup'],
  activity: ['activity', 'activities'],
  activity1: ['activity1', 'activity'],
  activity2: ['activity2'],
  activity3: ['activity3'],
  dayOfWeek: ['dayofweek', 'day', 'days', 'daysofweek'],
  startTime: ['starttime', 'start'],
  endTime: ['endtime', 'end'],
  frequency: ['frequency', 'cadence', 'recurrence', 'howoften'],
  frequencyNotes: [
    'frequencynotes',
    'frequencynote',
    'frequency_notes',
    'freqnotes',
    'freqnote',
    'frequencynot',
    'recurrencenotes',
  ],
  price: ['price', 'cost'],
  preRegistration: ['preregistration', 'prereg', 'registration', 'rsvp', 'preregister'],
  registrationUrl: [
    'registrationurl',
    'preregistrationurl',
    'preregurl',
    'rsvpurl',
    'regurl',
    'registrationlink',
    'preregistrationlink',
    'rsvplink',
  ],
  map: ['map', 'googlemap', 'googlemaplink', 'maps'],
  contact: ['contact', 'whatsapp', 'phone'],
  url1: ['url1', 'primaryurl', 'mainurl'],
  url1Notes: ['url1notes', 'url1note'],
  url2: ['url2', 'secondaryurl'],
  url2Notes: ['url2notes', 'url2note'],
  about: ['about', 'description'],
  notes: ['notes', 'note'],
  lastVerified: ['lastverified', 'lastverifieddate', 'verifieddate', 'verified'],
};

function dedupeStrings(values: string[]): string[] {
  const unique: string[] = [];
  for (const val of values) {
    const trimmed = val.trim();
    if (trimmed && !unique.some((u) => u.toLowerCase() === trimmed.toLowerCase())) {
      unique.push(trimmed);
    }
  }
  return unique;
}

function splitCommaList(value: string): string[] {
  return value ? value.split(',').map((s) => s.trim()).filter(Boolean) : [];
}

function normalizeMedellinText(text: string): string {
  if (!text) return text;
  return text.replace(
    /(^|[\s,(["'“‘-])medellin(?=$|[\s,)\]”’"';:!?-]|\.(?:\s|$))/gi,
    '$1Medellín'
  );
}

function normalizeOrganizerName(raw: string): string {
  if (!raw) return raw;
  const trimmed = raw.trim();
  const hostedMatch = trimmed.match(/^(hosted\s+by\s+)(.+)$/i);
  const prefix = hostedMatch ? hostedMatch[1] : '';
  const body = (hostedMatch ? hostedMatch[2] : trimmed).trim();
  if (
    !body ||
    body.startsWith('@') ||
    /\.[a-z]{2,}/i.test(body) ||
    /^https?:\/\//i.test(body)
  ) {
    return trimmed;
  }
  const fixedBody = body.replace(/^[a-z\u00e0-\u00ff]/, (ch) => ch.toUpperCase());
  return prefix ? `${prefix}${fixedBody}` : fixedBody;
}

function resolveCityConfig(cityOrTab?: CityConfig | string): CityConfig {
  if (typeof cityOrTab === 'string') {
    return (
      CITIES[cityOrTab] || {
        slug: cityOrTab.toLowerCase().replace(/\s+/g, '-'),
        name: cityOrTab,
        region: '',
        heroLocation: cityOrTab,
        timeZone: 'America/Denver',
        sheetTab: cityOrTab,
      }
    );
  }
  return cityOrTab || CITIES['medellin-colombia'];
}

async function loadEvents(
  cityOrTab?: CityConfig | string,
  revalidateSeconds: number = 14400
): Promise<Event[]> {
  try {
    const cityConfig = resolveCityConfig(cityOrTab);
    const targetId = cityConfig.spreadsheetId || MAIN_SPREADSHEET_ID;
    const rows = await fetchSheetTabRows(
      {
        spreadsheetId: targetId,
        sheetTab: cityConfig.sheetTab,
        sheetGid: cityConfig.sheetGid,
        csvUrl: cityConfig.csvUrl,
      },
      revalidateSeconds
    );
    if (rows.length < 2) {
      console.error(
        `[Someplace Social] No live sheet data found for ${cityConfig.sheetTab} (${targetId})`
      );
      return [];
    }

    const headerRow = rows[0].map(normalizeHeader);
    const headerIndexMap: Record<string, number> = {};
    for (const field of Object.keys(HEADER_ALIASES)) {
      const foundIdx = headerRow.findIndex((h) => HEADER_ALIASES[field].includes(h));
      if (foundIdx !== -1) {
        headerIndexMap[field] = foundIdx;
      }
    }
    if (Object.keys(headerIndexMap).length === 0) {
      console.error(
        `[Someplace Social] Missing recognizable header row for ${cityConfig.sheetTab} (${targetId})`
      );
      return [];
    }

    const isMedellin =
      cityConfig.slug === 'medellin-colombia' ||
      cityConfig.countryCode === 'CO' ||
      cityConfig.sheetTab.toLowerCase() === 'medellin';

    const cleanCell = (cell: string): string => {
      const trimmed = (cell || '').trim();
      return trimmed.toLowerCase() === 'x' ? '' : trimmed;
    };

    const events = rows
      .slice(1)
      .map((row): Event | null => {
        if (row.length === 0 || row.every((cell) => cleanCell(cell) === '')) {
          return null;
        }
        const getValue = (field: string): string => {
          const colIdx = headerIndexMap[field];
          return colIdx !== undefined && colIdx < row.length ? cleanCell(row[colIdx]) : '';
        };
        const formatText = (val: string): string =>
          isMedellin ? normalizeMedellinText(val) : val;

        const uniqueAges = dedupeStrings(splitCommaList(getValue('age')));
        const rawActivity = getValue('activity');
        const activityParts = rawActivity
          ? splitCommaList(rawActivity)
          : [getValue('activity1'), getValue('activity2'), getValue('activity3')].flatMap(
              splitCommaList
            );
        const uniqueActs = dedupeStrings(activityParts);

        return {
          id: getValue('id'),
          title: formatText(getValue('title')),
          venue: formatText(getValue('venue')),
          venueUrl: getValue('venueUrl'),
          organization: normalizeOrganizerName(formatText(getValue('organization'))),
          organizerUrl: getValue('organizerUrl'),
          location: formatText(getValue('location')),
          area: formatText(getValue('area')),
          age: uniqueAges.join(', '),
          ages: uniqueAges,
          activity: uniqueActs.join(', '),
          activities: uniqueActs,
          dayOfWeek: normalizeDayOfWeek(getValue('dayOfWeek')),
          startTime: getValue('startTime'),
          endTime: getValue('endTime'),
          frequency: getValue('frequency'),
          frequencyNotes: getValue('frequencyNotes'),
          price: getValue('price'),
          preRegistration: getValue('preRegistration'),
          registrationUrl: getValue('registrationUrl'),
          map: getValue('map'),
          contact: getValue('contact'),
          url1: getValue('url1'),
          url1Notes: getValue('url1Notes'),
          url2: getValue('url2'),
          url2Notes: getValue('url2Notes'),
          about: formatText(getValue('about')),
          notes: formatText(getValue('notes')),
          lastVerified: getValue('lastVerified'),
        };
      })
      .filter((event): event is Event => event !== null && Boolean(event.title));

    return events.flatMap(expandEventSchedules);
  } catch (error) {
    console.error('Error fetching events:', error);
    return [];
  }
}

// Cache the parsed events, not just the sheet fetch: event/city pages are
// dynamic (searchParams), so without this every visit re-parses the whole
// city sheet. Empty results throw so a sheet outage is never cached.
export async function getEvents(
  cityOrTab?: CityConfig | string,
  revalidateSeconds: number = 14400
): Promise<Event[]> {
  if (process.env.NODE_ENV === 'development') {
    return loadEvents(cityOrTab, revalidateSeconds);
  }
  const cityConfig = resolveCityConfig(cityOrTab);
  const targetId = cityConfig.spreadsheetId || MAIN_SPREADSHEET_ID;
  try {
    return await unstable_cache(
      async () => {
        const events = await loadEvents(cityConfig, revalidateSeconds);
        if (events.length === 0) {
          throw new Error(`No events loaded for ${cityConfig.sheetTab}`);
        }
        return events;
      },
      ['events', cityConfig.slug, cityConfig.sheetTab, targetId],
      { revalidate: revalidateSeconds }
    )();
  } catch {
    return [];
  }
}
