import type { MetadataRoute } from 'next';
import { SITE_URL, getAllCities } from './lib/cities';
import { getEvents } from './lib/google-sheets';
import {
  doesRowMatchCity,
  getAllPageDescriptions,
} from './lib/page-descriptions';
import { getLastUpdatedFromEvents, parseLastUpdatedDate } from './events/date-utils';
import { getEventSlug } from './events/slug-utils';

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = SITE_URL;
  const cities = getAllCities().filter((city) => !city.unlisted);

  const [allPageDescriptions, cityData] = await Promise.all([
    getAllPageDescriptions(3600),
    Promise.all(
      cities.map(async (city) => {
        const events = await getEvents(city, 3600);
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
    ({ citySlug, lastModified }) => [
      {
        url: `${baseUrl}/${citySlug}/events`,
        ...(lastModified ? { lastModified } : {}),
      },
      {
        url: `${baseUrl}/${citySlug}/contact`,
      },
    ]
  );

  const seenLandingUrls = new Set<string>();
  const landingUrls: MetadataRoute.Sitemap = [];
  for (const { city, citySlug, lastModified } of cityData) {
    for (const page of allPageDescriptions) {
      if (!page.isLandingPage || !doesRowMatchCity(page.city, city)) continue;
      const url = `${baseUrl}/${citySlug}/events/${page.slug}`;
      if (seenLandingUrls.has(url)) continue;
      seenLandingUrls.add(url);
      landingUrls.push({
        url,
        ...(lastModified ? { lastModified } : {}),
      });
    }
  }

  const seenEventUrls = new Set<string>();
  const eventUrls: MetadataRoute.Sitemap = [];
  for (const { citySlug, events } of cityData) {
    for (const ev of events) {
      const url = `${baseUrl}/${citySlug}/events/${getEventSlug(ev)}`;
      if (seenEventUrls.has(url)) continue;
      seenEventUrls.add(url);
      eventUrls.push({ url });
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
