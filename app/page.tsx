import type { Metadata } from 'next';
import { SITE_URL, getListedCities } from './lib/cities';
import { getEvents } from './lib/google-sheets';
import { getHomePageCopy } from './lib/page-descriptions';
import HomeView from './components/HomeView';

export const revalidate = 14400;

const DEFAULT_HOME_TITLE = 'Someplace Social | Regular Things To Do Near You';
const DEFAULT_HOME_DESCRIPTION =
  'Free, ad-free guide to recurring local events: language exchanges, trivia, dance classes, run clubs and more in Medellín, Fort Collins, Boulder and Denver.';

export async function generateMetadata(): Promise<Metadata> {
  const homeCopy = await getHomePageCopy(14400);
  const title = homeCopy?.title || DEFAULT_HOME_TITLE;
  const description = homeCopy?.intro || DEFAULT_HOME_DESCRIPTION;

  return {
    title: { absolute: title },
    description,
    alternates: {
      canonical: '/',
    },
    openGraph: {
      title,
      description,
      url: '/',
      siteName: 'Someplace Social',
      locale: 'en_US',
      type: 'website',
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
    },
  };
}

export default async function Home() {
  const homeCopy = await getHomePageCopy(14400);
  const description = homeCopy?.intro || DEFAULT_HOME_DESCRIPTION;
  const cities = await Promise.all(
    getListedCities().map(async (city) => ({
      slug: city.slug,
      name: city.name,
      region: city.region,
      eventCount: (await getEvents(city, 14400)).length,
    }))
  );

  const websiteJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: 'Someplace Social',
    url: SITE_URL,
    description,
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(websiteJsonLd).replace(/</g, '\\u003c'),
        }}
      />
      <HomeView h1={homeCopy?.h1} intro={homeCopy?.intro} cities={cities} />
    </>
  );
}