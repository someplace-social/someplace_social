import { notFound, permanentRedirect, redirect } from 'next/navigation';
import type { Metadata } from 'next';
import {
  SITE_URL,
  getCityBySlug,
  getCityPriceConfig,
  getCityTimeZone,
} from '../lib/cities';
import {
  type Lang,
  cityHasSpanish,
  eventsBasePath,
  localizeHref,
  ui,
} from '../lib/i18n';
import { getEvents } from '../lib/google-sheets';
import {
  getPageDescriptionsForCity,
  matchPageDescriptionBySlug,
} from '../lib/page-descriptions';
import { getLastUpdatedFromEvents } from './date-utils';
import { getCertainNextEventOccurrence } from './event-helpers';
import {
  buildEventItemListJsonLd,
  buildEventJsonLd,
  buildEventMetaDescription,
  getEventsMatchingFilterState,
} from './event-seo';
import {
  hasAnySearchParams,
  mergeFilterStates,
  parseFilterQueryParams,
} from './filter-url-utils';
import { resolveEventBySlug } from './slug-utils';
import CityEventsView from './CityEventsView';
import EventDetailView from '../[city]/events/[event]/EventDetailView';

type SearchParams = Record<string, string | string[] | undefined> | undefined;

function languageAlternates(
  citySlug: string,
  tail: string
): Metadata['alternates'] {
  if (!cityHasSpanish({ slug: citySlug })) return undefined;
  return {
    languages: {
      en: `/${citySlug}/events/${tail}`,
      es: `/es/${citySlug}/events/${tail}`,
      'x-default': `/${citySlug}/events/${tail}`,
    },
  };
}

const ROBOTS_INDEX: Metadata['robots'] = {
  index: true,
  follow: true,
  googleBot: { index: true, follow: true },
};
const ROBOTS_NOINDEX: Metadata['robots'] = {
  index: false,
  follow: true,
  googleBot: { index: false, follow: true },
};

export async function eventRouteMetadata(
  citySlug: string,
  eventSlug: string,
  searchParams: SearchParams,
  lang: Lang
): Promise<Metadata> {
  const sParams = searchParams;
  const city = getCityBySlug(citySlug);
  if (!city || (lang === 'es' && !cityHasSpanish(city))) {
    return {
      title: 'City Not Found',
      robots: { index: false, follow: false },
    };
  }

  const [pageDescriptions, events] = await Promise.all([
    getPageDescriptionsForCity(city, 14400, lang),
    getEvents(city, 14400),
  ]);

  const landingPage = matchPageDescriptionBySlug(pageDescriptions, eventSlug);
  if (landingPage) {
    const hasQueryParams = hasAnySearchParams(sParams);
    const selfPath = `${eventsBasePath(city.slug, lang)}/${landingPage.slug}`;
    const canonicalPath = hasQueryParams
      ? eventsBasePath(city.slug, lang)
      : selfPath;

    return {
      title: { absolute: landingPage.title },
      description: landingPage.intro,
      alternates: {
        canonical: canonicalPath,
        ...(languageAlternates(city.slug, landingPage.slug) ?? {}),
      },
      openGraph: {
        title: landingPage.title,
        description: landingPage.intro,
        url: selfPath,
        siteName: 'Someplace Social',
        type: 'website',
        ...(lang === 'es' ? { locale: 'es_CO' } : {}),
      },
      twitter: {
        card: 'summary_large_image',
        title: landingPage.title,
        description: landingPage.intro,
      },
      robots: hasQueryParams || city.unlisted ? ROBOTS_NOINDEX : ROBOTS_INDEX,
    };
  }

  const resolved = resolveEventBySlug(events, eventSlug);
  if (!resolved) {
    return {
      title: lang === 'es' ? `Eventos en ${city.name}` : `${city.name} Events`,
      robots: { index: false, follow: false },
    };
  }

  const { event, canonicalSlug } = resolved;
  const pageTitle =
    lang === 'es'
      ? `${event.title} — Eventos en ${city.name}`
      : `${event.title} — ${city.name} Events`;
  const fullTitle = `${pageTitle} | Someplace Social`;
  const description = buildEventMetaDescription(event, city, lang);
  const canonicalPath = `${eventsBasePath(city.slug, lang)}/${canonicalSlug}`;
  return {
    title: pageTitle,
    description,
    alternates: {
      canonical: canonicalPath,
      ...(languageAlternates(city.slug, canonicalSlug) ?? {}),
    },
    openGraph: {
      title: fullTitle,
      description,
      url: canonicalPath,
      siteName: 'Someplace Social',
      type: 'website',
      ...(lang === 'es' ? { locale: 'es_CO' } : {}),
    },
    twitter: {
      card: 'summary_large_image',
      title: fullTitle,
      description,
    },
    robots: city.unlisted ? ROBOTS_NOINDEX : ROBOTS_INDEX,
  };
}

export async function EventRoutePage({
  citySlug,
  eventSlug,
  searchParams,
  lang,
}: {
  citySlug: string;
  eventSlug: string;
  searchParams: SearchParams;
  lang: Lang;
}) {
  const sParams = searchParams;
  const city = getCityBySlug(citySlug);
  if (!city || (lang === 'es' && !cityHasSpanish(city))) {
    notFound();
  }

  const [pageDescriptions, events] = await Promise.all([
    getPageDescriptionsForCity(city, 14400, lang),
    getEvents(city, 14400),
  ]);

  const t = ui(lang);
  const basePath = eventsBasePath(city.slug, lang);

  const landingPage = matchPageDescriptionBySlug(pageDescriptions, eventSlug);
  if (landingPage) {
    if (city.slug !== citySlug || landingPage.slug !== eventSlug) {
      permanentRedirect(`${basePath}/${landingPage.slug}`);
    }

    const lastUpdated = getLastUpdatedFromEvents(events, lang);
    const queryFilters = parseFilterQueryParams(
      sParams,
      getCityPriceConfig(city)
    );
    const effectiveFilters = mergeFilterStates(
      landingPage.filters,
      queryFilters
    );
    const landingKey = `${city.slug}:${lang}:${landingPage.slug}:${JSON.stringify(
      effectiveFilters
    )}`;

    const breadcrumbsJsonLd = {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        {
          '@type': 'ListItem',
          position: 1,
          name: t.breadcrumbHome,
          item: SITE_URL,
        },
        {
          '@type': 'ListItem',
          position: 2,
          name: t.breadcrumbCityEvents(city.name),
          item: `${SITE_URL}${basePath}`,
        },
        {
          '@type': 'ListItem',
          position: 3,
          name: landingPage.h1,
          item: `${SITE_URL}${basePath}/${landingPage.slug}`,
        },
      ],
    };

    const itemListJsonLd = buildEventItemListJsonLd(
      getEventsMatchingFilterState(events, city, effectiveFilters),
      city,
      lang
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
          lang={lang}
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
    redirect(basePath);
  }
  if (!resolved.isCanonical || city.slug !== citySlug) {
    permanentRedirect(`${basePath}/${resolved.canonicalSlug}`);
  }

  const { event, canonicalSlug } = resolved;
  const timeZone = getCityTimeZone(city);
  const nextOccurrence = getCertainNextEventOccurrence(
    event,
    timeZone,
    90,
    new Date(),
    lang
  );
  const canonicalUrl = `${SITE_URL}${localizeHref(
    `/${city.slug}/events/${canonicalSlug}`,
    lang
  )}`;
  const eventJsonLd = buildEventJsonLd(
    event,
    city,
    canonicalUrl,
    nextOccurrence,
    lang
  );

  const breadcrumbsJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        name: t.breadcrumbHome,
        item: SITE_URL,
      },
      {
        '@type': 'ListItem',
        position: 2,
        name: t.breadcrumbCityEvents(city.name),
        item: `${SITE_URL}${basePath}`,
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
        lang={lang}
        event={event}
        initialNextLabel={nextOccurrence?.label ?? null}
      />
    </>
  );
}
