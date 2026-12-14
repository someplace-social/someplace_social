import { notFound, permanentRedirect } from 'next/navigation';
import { getCityBySlug } from '../../lib/cities';
import { cityHasSpanish, eventsBasePath } from '../../lib/i18n';

type PageProps = {
  params: Promise<{ city: string }>;
};

export default async function CityRootPageEs({ params }: PageProps) {
  const { city: citySlug } = await params;
  const city = getCityBySlug(citySlug);
  if (!city || !cityHasSpanish(city)) {
    notFound();
  }
  permanentRedirect(eventsBasePath(city.slug, 'es'));
}
