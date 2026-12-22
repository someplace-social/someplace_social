import { notFound, permanentRedirect } from 'next/navigation';
import type { Metadata } from 'next';
import {
  SITE_URL,
  getCityBySlug,
  getCityPriceConfig,
} from '../lib/cities';
import {
  type Lang,
  cityHasSpanish,
  eventsBasePath,
  ui,
} from '../lib/i18n';
import { getEvents } from '../lib/google-sheets';
import { getCityPageDescriptions } from '../lib/page-descriptions';
import { getLastUpdatedFromEvents } from './date-utils';
import {
  buildEventItemListJsonLd,
  getEventsMatchingFilterState,
} from './event-seo';
import {
  hasAnySearchParams,
  parseFilterQueryParams,
} from './filter-url-utils';
import CityEventsView from './CityEventsView';

type SearchParams = Record<string, string | string[] | undefined> | undefined;

function languageAlternates(citySlug: string): Metadata['alternates'] {
  if (!cityHasSpanish({ slug: citySlug })) return undefined;
  return {
    languages: {
      en: `/${citySlug}/events`,
      es: `/es/${citySlug}/events`,
      'x-default': `/${citySlug}/events`,
    },
  };
}

export async function cityEventsMetadata(
  citySlug: string,
  searchParams: SearchParams,
  lang: Lang
): Promise<Metadata> {
  const sParams = searchParams;
  const hasQueryParams = hasAnySearchParams(sParams);
  const isAllTab = sParams?.tab === 'all';
  const city = getCityBySlug(citySlug);
  if (!city || (lang === 'es' && !cityHasSpanish(city))) {
    return {
      title: 'City Not Found',
      robots: { index: false, follow: false },
    };
  }

  const { mainCopy } = await getCityPageDescriptions(city, 14400, lang);
  const basePath = eventsBasePath(city.slug, lang);
  const t = ui(lang);

  const fallbackTitle =
    lang === 'es'
      ? `Eventos y actividades en ${city.name} esta semana`
      : `${city.name} Events & Activities This Week`;
  const allTabTitle =
    lang === 'es'
      ? `Todos los eventos y actividades de ${city.name} · Directorio completo`
      : `All ${city.name} Events & Activities · Full Directory`;
  const title = isAllTab
    ? allTabTitle
    : mainCopy?.title
    ? { absolute: mainCopy.title }
    : fallbackTitle;
  const fullTitle = isAllTab
    ? `${allTabTitle} | Someplace Social`
    : mainCopy?.title || `${fallbackTitle} | Someplace Social`;
  const description = isAllTab
    ? lang === 'es'
      ? `Directorio completo de todos los eventos comunitarios semanales, encuentros recurrentes, clases y reuniones sociales en ${city.heroLocation}.`
      : `Complete directory of all weekly community events, recurring meetups, classes, and social gatherings in ${city.heroLocation}.`
    : mainCopy?.intro ||
      (lang === 'es'
        ? `Eventos comunitarios semanales, clases y actividades sociales en ${city.heroLocation}. Planes gratis y económicos.`
        : `Weekly community events, classes, and social activities in ${city.heroLocation}. Free and affordable group gatherings.`);

  return {
    title,
    description,
    alternates: {
      canonical: basePath,
      ...(languageAlternates(city.slug) ?? {}),
    },
    openGraph: {
      title: fullTitle,
      description,
      url: basePath,
      siteName: 'Someplace Social',
      type: 'website',
      ...(lang === 'es' ? { locale: 'es_CO' } : {}),
    },
    twitter: {
      card: 'summary_large_image',
      title: fullTitle,
      description,
    },
    robots:
      hasQueryParams || city.unlisted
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

export async function CityEventsRoutePage({
  citySlug,
  searchParams,
  lang,
}: {
  citySlug: string;
  searchParams: SearchParams;
  lang: Lang;
}) {
  const sParams = searchParams;
  const city = getCityBySlug(citySlug);
  if (!city || (lang === 'es' && !cityHasSpanish(city))) {
    notFound();
  }
  if (city.slug !== citySlug) {
    permanentRedirect(eventsBasePath(city.slug, lang));
  }

  const [events, { mainCopy, landingPages }] = await Promise.all([
    getEvents(city, 14400),
    getCityPageDescriptions(city, 14400, lang),
  ]);
  const lastUpdated = getLastUpdatedFromEvents(events, lang);
  const initialFilters = parseFilterQueryParams(
    sParams,
    getCityPriceConfig(city)
  );
  const filterViewKey = `${city.slug}:${lang}:${JSON.stringify(initialFilters)}`;
  const t = ui(lang);
  const basePath = eventsBasePath(city.slug, lang);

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
    ],
  };

  const itemListJsonLd = buildEventItemListJsonLd(
    getEventsMatchingFilterState(events, city, initialFilters),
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
        key={filterViewKey}
        city={city}
        lang={lang}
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
