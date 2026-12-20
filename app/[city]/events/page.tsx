import type { Metadata } from 'next';
import { getAllCitySlugs } from '../../lib/cities';
import {
  CityEventsRoutePage,
  cityEventsMetadata,
} from '../../events/CityEventsRoute';

export const revalidate = 14400;

type PageProps = {
  params: Promise<{ city: string }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateStaticParams() {
  return getAllCitySlugs().map((city) => ({ city }));
}

export async function generateMetadata({
  params,
  searchParams,
}: PageProps): Promise<Metadata> {
  const { city: citySlug } = await params;
  const sParams = searchParams ? await searchParams : undefined;
  return cityEventsMetadata(citySlug, sParams, 'en');
}

export default async function CityEventsPage({ params, searchParams }: PageProps) {
  const { city: citySlug } = await params;
  const sParams = searchParams ? await searchParams : undefined;
  return (
    <CityEventsRoutePage citySlug={citySlug} searchParams={sParams} lang="en" />
  );
}
