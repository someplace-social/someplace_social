import type { Metadata } from 'next';
import { CITIES } from '../lib/cities';
import { getEvents } from '../lib/google-sheets';
import LikedView, { type LikedCityData } from './LikedView';

// Personal page: likes are read from localStorage in the browser.
// The page itself is static and shared by everyone; it carries every
// city's events (already cached per city) and filters client-side.
export const revalidate = 3600;

export const metadata: Metadata = {
  title: 'Liked events',
  robots: { index: false, follow: true },
};

export async function loadLikedCities(): Promise<LikedCityData[]> {
  return Promise.all(
    Object.values(CITIES).map(async (city) => ({
      city,
      events: await getEvents(city, (city as { revalidateSeconds?: number }).revalidateSeconds ?? 28800),
    }))
  );
}

export default async function LikedPage() {
  const cities = await loadLikedCities();
  return <LikedView cities={cities} lang="en" />;
}
