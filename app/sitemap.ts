import type { MetadataRoute } from 'next';
import { SITE_URL, getAllCities } from './lib/cities';
import { getEvents } from './lib/google-sheets';
import { getPageDescriptionsForCity } from './lib/page-descriptions';
import { getLastUpdatedFromEvents, parseLastUpdatedDate } from './events/date-utils';
import { getEventSlug } from './events/slug-utils';

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = SITE_URL;
  const cities = getAllCities();

  const cityData = await Promise.all(
    cities.map(async (city) => {
      const [events, pageDescriptions] = await Promise.all([
        getEvents(city, 3600),
        getPageDescriptionsForCity(city, 3600),
      ]);
      const lastUpdatedRaw = getLastUpdatedFromEvents(events);
      return {
        citySlug: city.slug,
        events,
        pageDescriptions,
        lastModified: parseLastUpdatedDate(lastUpdatedRaw),
      };
    })
  );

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
  for (const { citySlug, pageDescriptions, lastModified } of cityData) {
    for (const page of pageDescriptions) {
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