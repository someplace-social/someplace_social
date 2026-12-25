import { notFound, permanentRedirect } from 'next/navigation';
import { getAllCitySlugs, getCityBySlug } from '../lib/cities';
type PageProps = {
  params: Promise<{ city: string }>;
};

export async function generateStaticParams() {
  return getAllCitySlugs().map((city) => ({ city }));
}
export default async function CityRootPage({ params }: PageProps) {
  const { city: citySlug } = await params;
  const city = getCityBySlug(citySlug);
  if (!city) {
    notFound();
  }
  permanentRedirect(`/${city.slug}/events`);
}