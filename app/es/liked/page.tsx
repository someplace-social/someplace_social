import type { Metadata } from 'next';
import LikedView from '../../liked/LikedView';
import { loadLikedCities } from '../../liked/page';

export const revalidate = 3600;

export const metadata: Metadata = {
  title: 'Eventos favoritos',
  robots: { index: false, follow: true },
};

export default async function LikedPageEs() {
  const cities = await loadLikedCities();
  return <LikedView cities={cities} lang="es" />;
}
