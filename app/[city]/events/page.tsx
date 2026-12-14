import { notFound, permanentRedirect } from 'next/navigation';
import type { Metadata } from 'next';
import {
  SITE_URL,
  getAllCitySlugs,
  getCityBySlug,
  getCityPriceConfig,
} from '../../lib/cities';
import { getEvents } from '../../lib/google-sheets';
import { getCityPageDescriptions } from '../../lib/page-descriptions';
import { getLastUpdatedFromEvents } from '../../events/date-utils';
import {
  buildEventItemListJsonLd,
  getEventsMatchingFilterState,
} from '../../events/event-seo';
import {
  hasAnySearchParams,
  parseFilterQueryParams,
} from '../../events/filter-url-utils';
import CityEventsView from '../../events/CityEventsView';

export const revalidate = 60;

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
  const hasQueryParams = hasAnySearchParams(sParams);
  const isAllTab = sParams?.tab === 'all';
  const city = getCityBySlug(citySlug);
  if (!city) {
    return {
      title: 'City Not Found',
      robots: { index: false, follow: false },
    };
  }

  const { mainCopy } = await getCityPageDescriptions(city, 60);
  const basePath = `/${city.slug}/events`;

  const fallbackTitle = `${city.name} Events & Activities This Week`;
  const title = isAllTab
    ? `All ${city.name} Events & Activities · Full Directory`
    : mainCopy?.title
    ? { absolute: mainCopy.title }
    : fallbackTitle;
  const fullTitle = isAllTab
    ? `All ${city.name} Events & Activities · Full Directory | Someplace Social`
    : mainCopy?.title || `${fallbackTitle} | Someplace Social`;
  const description = isAllTab
    ? `Complete directory of all weekly community events, recurring meetups, classes, and social gatherings in ${city.heroLocation}.`
    : mainCopy?.intro ||
      `Weekly community events, classes, and social activities in ${city.heroLocation}. Free and affordable group gatherings.`;

  return {
    title,
    description,
    alternates: {
      canonical: basePath,
    },
    openGraph: {
      title: fullTitle,
      description,
      url: basePath,
      siteName: 'Someplace Social',
      type: 'website',
    },
    twitter: {
      card: 'summary_large_image',
      title: fullTitle,
      description,
    },
    robots: hasQueryParams
      ? {
          index: false,
          follow: true,
          googleBot: {
            index: false,
            follow: true,
          },
        }
      : {
          index: true,
          follow: true,
          googleBot: {
            index: true,
            follow: true,
          },
        },
  };
}

export default async function CityEventsPage({ params, searchParams }: PageProps) {
  const { city: citySlug } = await params;
  const sParams = searchParams ? await searchParams : undefined;
  const city = getCityBySlug(citySlug);
  if (!city) {
    notFound();
  }
  if (city.slug !== citySlug) {
    permanentRedirect(`/${city.slug}/events`);
  }

  const [events, { mainCopy, landingPages }] = await Promise.all([
    getEvents(city, 60),
    getCityPageDescriptions(city, 60),
  ]);
  const lastUpdated = getLastUpdatedFromEvents(events);
  const initialFilters = parseFilterQueryParams(
    sParams,
    getCityPriceConfig(city)
  );
  const filterViewKey = `${city.slug}:${JSON.stringify(initialFilters)}`;

  const breadcrumbsJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        name: 'Home',
        item: SITE_URL,
      },
      {
        '@type': 'ListItem',
        position: 2,
        name: `${city.name} Events`,
        item: `${SITE_URL}/${city.slug}/events`,
      },
    ],
  };

  const itemListJsonLd = buildEventItemListJsonLd(
    getEventsMatchingFilterState(events, city, initialFilters),
    city
  );

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(breadcrumbsJsonLd).replace(/</g, '\\u003c'),
        }}
      />
      {itemListJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(itemListJsonLd).replace(/</g, '\\u003c'),
          }}
        />
      )}
      <CityEventsView
        key={filterViewKey}
        city={city}
        initialEvents={events}
        lastUpdated={lastUpdated}
        initialTab={sParams?.tab === 'all' ? 'all' : undefined}
        initialFilters={initialFilters}
        landingPages={landingPages}
        mainPageCopy={mainCopy}
      />
    </>
  );
}