import { notFound, permanentRedirect, redirect } from 'next/navigation';
import type { Metadata } from 'next';
import {
  SITE_URL,
  getAllCities,
  getCityBySlug,
  getCityPriceConfig,
  getCityTimeZone,
} from '../../../lib/cities';
import { getEvents } from '../../../lib/google-sheets';
import {
  getPageDescriptionsForCity,
  matchPageDescriptionBySlug,
} from '../../../lib/page-descriptions';
import { getLastUpdatedFromEvents } from '../../../events/date-utils';
import { getCertainNextEventOccurrence } from '../../../events/event-helpers';
import {
  buildEventItemListJsonLd,
  buildEventJsonLd,
  buildEventMetaDescription,
  getEventsMatchingFilterState,
} from '../../../events/event-seo';
import {
  hasAnySearchParams,
  mergeFilterStates,
  parseFilterQueryParams,
} from '../../../events/filter-url-utils';
import { getEventSlug, resolveEventBySlug } from '../../../events/slug-utils';
import CityEventsView from '../../../events/CityEventsView';
import EventDetailView from './EventDetailView';

export const revalidate = 60;

type PageProps = {
  params: Promise<{ city: string; event: string }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateStaticParams() {
  const cities = getAllCities();
  const allParams = await Promise.all(
    cities.map(async (city) => {
      const [events, pageDescriptions] = await Promise.all([
        getEvents(city, 60),
        getPageDescriptionsForCity(city, 60),
      ]);
      const seen = new Set<string>();
      const out: { city: string; event: string }[] = [];

      for (const page of pageDescriptions) {
        if (!seen.has(page.slug)) {
          seen.add(page.slug);
          out.push({ city: city.slug, event: page.slug });
        }
      }
      for (const ev of events) {
        const slug = getEventSlug(ev);
        if (!seen.has(slug)) {
          seen.add(slug);
          out.push({ city: city.slug, event: slug });
        }
      }
      return out;
    })
  );
  return allParams.flat();
}

export async function generateMetadata({
  params,
  searchParams,
}: PageProps): Promise<Metadata> {
  const { city: citySlug, event: eventSlug } = await params;
  const sParams = searchParams ? await searchParams : undefined;
  const city = getCityBySlug(citySlug);
  if (!city) {
    return {
      title: 'City Not Found',
      robots: { index: false, follow: false },
    };
  }

  const [pageDescriptions, events] = await Promise.all([
    getPageDescriptionsForCity(city, 60),
    getEvents(city, 60),
  ]);

  const landingPage = matchPageDescriptionBySlug(pageDescriptions, eventSlug);
  if (landingPage) {
    const hasQueryParams = hasAnySearchParams(sParams);
    const selfPath = `/${city.slug}/events/${landingPage.slug}`;
    const canonicalPath = hasQueryParams ? `/${city.slug}/events` : selfPath;

    return {
      title: { absolute: landingPage.title },
      description: landingPage.intro,
      alternates: {
        canonical: canonicalPath,
      },
      openGraph: {
        title: landingPage.title,
        description: landingPage.intro,
        url: selfPath,
        siteName: 'Someplace Social',
        type: 'website',
      },
      twitter: {
        card: 'summary_large_image',
        title: landingPage.title,
        description: landingPage.intro,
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

  const resolved = resolveEventBySlug(events, eventSlug);
  if (!resolved) {
    return {
      title: `${city.name} Events`,
      robots: { index: false, follow: false },
    };
  }

  const { event, canonicalSlug } = resolved;
  const pageTitle = `${event.title} — ${city.name} Events`;
  const fullTitle = `${pageTitle} | Someplace Social`;
  const description = buildEventMetaDescription(event, city);
  const canonicalPath = `/${city.slug}/events/${canonicalSlug}`;
  return {
    title: pageTitle,
    description,
    alternates: {
      canonical: canonicalPath,
    },
    openGraph: {
      title: fullTitle,
      description,
      url: canonicalPath,
      siteName: 'Someplace Social',
      type: 'website',
    },
    twitter: {
      card: 'summary_large_image',
      title: fullTitle,
      description,
    },
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
      },
    },
  };
}

export default async function EventOrLandingPage({
  params,
  searchParams,
}: PageProps) {
  const { city: citySlug, event: eventSlug } = await params;
  const sParams = searchParams ? await searchParams : undefined;
  const city = getCityBySlug(citySlug);
  if (!city) {
    notFound();
  }

  const [pageDescriptions, events] = await Promise.all([
    getPageDescriptionsForCity(city, 60),
    getEvents(city, 60),
  ]);

  const landingPage = matchPageDescriptionBySlug(pageDescriptions, eventSlug);
  if (landingPage) {
    if (city.slug !== citySlug || landingPage.slug !== eventSlug) {
      permanentRedirect(`/${city.slug}/events/${landingPage.slug}`);
    }

    const lastUpdated = getLastUpdatedFromEvents(events);
    const queryFilters = parseFilterQueryParams(
      sParams,
      getCityPriceConfig(city)
    );
    const effectiveFilters = mergeFilterStates(
      landingPage.filters,
      queryFilters
    );
    const landingKey = `${city.slug}:${landingPage.slug}:${JSON.stringify(
      effectiveFilters
    )}`;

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
        {
          '@type': 'ListItem',
          position: 3,
          name: landingPage.h1,
          item: `${SITE_URL}/${city.slug}/events/${landingPage.slug}`,
        },
      ],
    };

    const itemListJsonLd = buildEventItemListJsonLd(
      getEventsMatchingFilterState(events, city, effectiveFilters),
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
          key={landingKey}
          city={city}
          initialEvents={events}
          lastUpdated={lastUpdated}
          initialFilters={effectiveFilters}
          landingPages={pageDescriptions}
          activeLandingPage={landingPage}
        />
      </>
    );
  }

  const resolved = resolveEventBySlug(events, eventSlug);
  if (!resolved) {
    redirect(`/${city.slug}/events`);
  }
  if (!resolved.isCanonical || city.slug !== citySlug) {
    permanentRedirect(`/${city.slug}/events/${resolved.canonicalSlug}`);
  }

  const { event, canonicalSlug } = resolved;
  const timeZone = getCityTimeZone(city);
  const nextOccurrence = getCertainNextEventOccurrence(event, timeZone, 90);
  const canonicalUrl = `${SITE_URL}/${city.slug}/events/${canonicalSlug}`;
  const eventJsonLd = buildEventJsonLd(event, city, canonicalUrl, nextOccurrence);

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
      {
        '@type': 'ListItem',
        position: 3,
        name: event.title,
        item: canonicalUrl,
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(breadcrumbsJsonLd).replace(/</g, '\\u003c'),
        }}
      />
      {eventJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(eventJsonLd).replace(/</g, '\\u003c'),
          }}
        />
      )}
      <EventDetailView
        city={city}
        event={event}
        initialNextLabel={nextOccurrence?.label ?? null}
      />
    </>
  );
}