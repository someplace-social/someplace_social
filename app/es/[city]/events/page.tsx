import type { Metadata } from 'next';
import { SPANISH_CITY_SLUG } from '../../../lib/i18n';
import {
  CityEventsRoutePage,
  cityEventsMetadata,
} from '../../../events/CityEventsRoute';

export const revalidate = 14400;

type PageProps = {
  params: Promise<{ city: string }>;
};

export async function generateStaticParams() {
  return [{ city: SPANISH_CITY_SLUG }];
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { city: citySlug } = await params;
  return cityEventsMetadata(citySlug, 'es');
}

export default async function CityEventsPageEs({ params }: PageProps) {
  const { city: citySlug } = await params;
  return (
    <CityEventsRoutePage citySlug={citySlug} lang="es" />
  );
}
