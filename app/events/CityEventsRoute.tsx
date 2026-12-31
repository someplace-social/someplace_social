import { notFound, permanentRedirect } from 'next/navigation';
import type { Metadata } from 'next';
import {
  SITE_URL,
  getCityBySlug,
  getCityRevalidateSeconds,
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
import { createEmptyFilterState } from './filter-url-utils';
import CityEventsViewWithQuery from './CityEventsViewWithQuery';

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
  lang: Lang
): Promise<Metadata> {
  const city = getCityBySlug(citySlug);
  if (!city || (lang === 'es' && !cityHasSpanish(city))) {
    return {
      title: 'City Not Found',
      robots: { index: false, follow: false },
    };
  }

  const { mainCopy } = await getCityPageDescriptions(city, 28800, lang);
  const basePath = eventsBasePath(city.slug, lang);
  const t = ui(lang);

  const fallbackTitle =
    lang === 'es'
      ? `Eventos y actividades en ${city.name} esta semana`
      : `${city.name} Events & Activities This Week`;
  const title = mainCopy?.title
    ? { absolute: mainCopy.title }
    : fallbackTitle;
  const fullTitle = mainCopy?.title || `${fallbackTitle} | Someplace Social`;
  const description =
    mainCopy?.intro ||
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
    robots: city.unlisted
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
  lang,
}: {
  citySlug: string;
  lang: Lang;
}) {
  const city = getCityBySlug(citySlug);
  if (!city || (lang === 'es' && !cityHasSpanish(city))) {
    notFound();
  }
  if (city.slug !== citySlug) {
    permanentRedirect(eventsBasePath(city.slug, lang));
  }

  const [events, { mainCopy, landingPages }] = await Promise.all([
    getEvents(city, getCityRevalidateSeconds(city)),
    getCityPageDescriptions(city, 28800, lang),
  ]);
  const lastUpdated = getLastUpdatedFromEvents(events, lang);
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
    getEventsMatchingFilterState(events, city, createEmptyFilterState()),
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
      <CityEventsViewWithQuery
        city={city}
        lang={lang}
        initialEvents={events}
        lastUpdated={lastUpdated}
        landingPages={landingPages}
        mainPageCopy={mainCopy}
      />
    </>
  );
}
