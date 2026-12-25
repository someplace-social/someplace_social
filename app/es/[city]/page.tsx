import { notFound, permanentRedirect } from 'next/navigation';
import { getCityBySlug } from '../../lib/cities';
import {
  SPANISH_CITY_SLUG,
  cityHasSpanish,
  eventsBasePath,
} from '../../lib/i18n';

type PageProps = {
  params: Promise<{ city: string }>;
};

export async function generateStaticParams() {
  return [{ city: SPANISH_CITY_SLUG }];
}

export default async function CityRootPageEs({ params }: PageProps) {
  const { city: citySlug } = await params;
  const city = getCityBySlug(citySlug);
  if (!city || !cityHasSpanish(city)) {
    notFound();
  }
  permanentRedirect(eventsBasePath(city.slug, 'es'));
}
