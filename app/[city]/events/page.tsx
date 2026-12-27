import type { Metadata } from 'next';
import { getAllCitySlugs } from '../../lib/cities';
import {
  CityEventsRoutePage,
  cityEventsMetadata,
} from '../../events/CityEventsRoute';

export const revalidate = 28800;

type PageProps = {
  params: Promise<{ city: string }>;
};

export async function generateStaticParams() {
  return getAllCitySlugs().map((city) => ({ city }));
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { city: citySlug } = await params;
  return cityEventsMetadata(citySlug, 'en');
}

export default async function CityEventsPage({ params }: PageProps) {
  const { city: citySlug } = await params;
  return (
    <CityEventsRoutePage citySlug={citySlug} lang="en" />
  );
}
