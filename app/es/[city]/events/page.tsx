import type { Metadata } from 'next';
import { SPANISH_CITY_SLUG } from '../../../lib/i18n';
import {
  CityEventsRoutePage,
  cityEventsMetadata,
} from '../../../events/CityEventsRoute';

export const revalidate = 14400;

type PageProps = {
  params: Promise<{ city: string }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateStaticParams() {
  return [{ city: SPANISH_CITY_SLUG }];
}

export async function generateMetadata({
  params,
  searchParams,
}: PageProps): Promise<Metadata> {
  const { city: citySlug } = await params;
  const sParams = searchParams ? await searchParams : undefined;
  return cityEventsMetadata(citySlug, sParams, 'es');
}

export default async function CityEventsPageEs({ params, searchParams }: PageProps) {
  const { city: citySlug } = await params;
  const sParams = searchParams ? await searchParams : undefined;
  return (
    <CityEventsRoutePage citySlug={citySlug} searchParams={sParams} lang="es" />
  );
}
