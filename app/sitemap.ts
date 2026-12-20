import type { MetadataRoute } from 'next';
import { SITE_URL, getAllCities } from './lib/cities';
import { SPANISH_CITY_SLUG } from './lib/i18n';
import { getEvents } from './lib/google-sheets';
import {
  doesRowMatchCity,
  getAllPageDescriptions,
} from './lib/page-descriptions';
import { getLastUpdatedFromEvents, parseLastUpdatedDate } from './events/date-utils';
import { getEventSlug } from './events/slug-utils';

export const revalidate = 14400;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = SITE_URL;
  const cities = getAllCities().filter((city) => !city.unlisted);

  const [allPageDescriptions, cityData] = await Promise.all([
    getAllPageDescriptions(14400),
    Promise.all(
      cities.map(async (city) => {
        const events = await getEvents(city, 14400);
        const lastUpdatedRaw = getLastUpdatedFromEvents(events);
        return {
          city,
          citySlug: city.slug,
          events,
          lastModified: parseLastUpdatedDate(lastUpdatedRaw),
        };
      })
    ),
  ]);

  const cityUrls: MetadataRoute.Sitemap = cityData.flatMap(
    ({ citySlug, lastModified }) => {
      const entries: MetadataRoute.Sitemap = [
        {
          url: `${baseUrl}/${citySlug}/events`,
          ...(lastModified ? { lastModified } : {}),
        },
        {
          url: `${baseUrl}/${citySlug}/contact`,
        },
      ];
      if (citySlug === SPANISH_CITY_SLUG) {
        const languages = {
          en: `${baseUrl}/${citySlug}/events`,
          es: `${baseUrl}/es/${citySlug}/events`,
        };
        entries[0] = { ...entries[0], alternates: { languages } };
        entries.push({
          url: `${baseUrl}/es/${citySlug}/events`,
          ...(lastModified ? { lastModified } : {}),
          alternates: { languages },
        });
      }
      return entries;
    }
  );

  const seenLandingUrls = new Set<string>();
  const landingUrls: MetadataRoute.Sitemap = [];
  for (const { city, citySlug, lastModified } of cityData) {
    for (const page of allPageDescriptions) {
      if (!page.isLandingPage || !doesRowMatchCity(page.city, city)) continue;
      const prefix =
        page.lang === 'es' ? `${baseUrl}/es/${citySlug}` : `${baseUrl}/${citySlug}`;
      const url = `${prefix}/events/${page.slug}`;
      if (seenLandingUrls.has(url)) continue;
      seenLandingUrls.add(url);
      const entry: MetadataRoute.Sitemap[number] = {
        url,
        ...(lastModified ? { lastModified } : {}),
      };
      if (citySlug === SPANISH_CITY_SLUG) {
        entry.alternates = {
          languages: {
            en: `${baseUrl}/${citySlug}/events/${page.slug}`,
            es: `${baseUrl}/es/${citySlug}/events/${page.slug}`,
          },
        };
      }
      landingUrls.push(entry);
    }
  }

  const seenEventUrls = new Set<string>();
  const eventUrls: MetadataRoute.Sitemap = [];
  for (const { citySlug, events } of cityData) {
    for (const ev of events) {
      const slug = getEventSlug(ev);
      const url = `${baseUrl}/${citySlug}/events/${slug}`;
      if (seenEventUrls.has(url)) continue;
      seenEventUrls.add(url);
      const entry: MetadataRoute.Sitemap[number] = { url };
      if (citySlug === SPANISH_CITY_SLUG) {
        entry.alternates = {
          languages: {
            en: url,
            es: `${baseUrl}/es/${citySlug}/events/${slug}`,
          },
        };
        eventUrls.push(entry);
        eventUrls.push({
          url: `${baseUrl}/es/${citySlug}/events/${slug}`,
          alternates: entry.alternates,
        });
      } else {
        eventUrls.push(entry);
      }
    }
  }

  return [
    { url: baseUrl },
    ...cityUrls,
    ...landingUrls,
    ...eventUrls,
    { url: `${baseUrl}/about` },
    { url: `${baseUrl}/contact` },
  ];
}
