import type { Metadata } from 'next';
import { getCityBySlug } from '../../../../lib/cities';
import { SPANISH_CITY_SLUG } from '../../../../lib/i18n';
import { getEvents } from '../../../../lib/google-sheets';
import { getPageDescriptionsForCity } from '../../../../lib/page-descriptions';
import { getEventSlug } from '../../../../events/slug-utils';
import {
  EventRoutePage,
  eventRouteMetadata,
} from '../../../../events/EventRoute';

export const revalidate = 14400;

type PageProps = {
  params: Promise<{ city: string; event: string }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateStaticParams() {
  const city = getCityBySlug(SPANISH_CITY_SLUG);
  if (!city) return [];
  const [events, pageDescriptions] = await Promise.all([
    getEvents(city, 14400),
    getPageDescriptionsForCity(city, 14400, 'es'),
  ]);
  const seen = new Set<string>();
  const out: { city: string; event: string }[] = [];
  for (const page of pageDescriptions) {
    if (!seen.has(page.slug)) {
      seen.add(page.slug);
      out.push({ city: city.slug, event: page.slug });
    }
  }
  for (const ev of events) {
    const slug = getEventSlug(ev);
    if (!seen.has(slug)) {
      seen.add(slug);
      out.push({ city: city.slug, event: slug });
    }
  }
  return out;
}

export async function generateMetadata({
  params,
  searchParams,
}: PageProps): Promise<Metadata> {
  const { city: citySlug, event: eventSlug } = await params;
  const sParams = searchParams ? await searchParams : undefined;
  return eventRouteMetadata(citySlug, eventSlug, sParams, 'es');
}

export default async function EventOrLandingPageEs({
  params,
  searchParams,
}: PageProps) {
  const { city: citySlug, event: eventSlug } = await params;
  const sParams = searchParams ? await searchParams : undefined;
  return (
    <EventRoutePage
      citySlug={citySlug}
      eventSlug={eventSlug}
      searchParams={sParams}
      lang="es"
    />
  );
}
