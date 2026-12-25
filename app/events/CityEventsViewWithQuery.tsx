'use client';
import { Suspense, useState, type ComponentProps } from 'react';
import { useSearchParams } from 'next/navigation';
import { getCityPriceConfig } from '../lib/cities';
import CityEventsView from './CityEventsView';
import {
  mergeFilterStates,
  parseFilterQueryParams,
  type EventFilterState,
} from './filter-url-utils';

type CityEventsViewProps = ComponentProps<typeof CityEventsView>;

export type CityEventsViewWithQueryProps = Omit<
  CityEventsViewProps,
  'initialFilters' | 'initialTab'
> & {
  // Landing-page preset filters. Query params override them field by field,
  // same merge the server used to do. Omit on the main listing page.
  baseFilters?: EventFilterState;
};

function QueryFilteredView({
  baseFilters,
  ...viewProps
}: CityEventsViewWithQueryProps) {
  const searchParams = useSearchParams();
  // Capture the query once on mount. Filter changes sync the URL with
  // history.replaceState, which also updates useSearchParams; re-parsing on
  // every change would remount the view and lose scroll/open-event state.
  // Back/forward is handled by the popstate listener in useCityEventsState.
  const [initialQuery] = useState(() => searchParams.toString());
  const queryFilters = parseFilterQueryParams(
    new URLSearchParams(initialQuery),
    getCityPriceConfig(viewProps.city)
  );
  const effectiveFilters = baseFilters
    ? mergeFilterStates(baseFilters, queryFilters)
    : queryFilters;

  return (
    <CityEventsView
      key={`${viewProps.city.slug}:${viewProps.lang ?? 'en'}:${
        viewProps.activeLandingPage?.slug ?? 'listing'
      }:${JSON.stringify(effectiveFilters)}`}
      {...viewProps}
      initialTab={effectiveFilters.tab === 'all' ? 'all' : undefined}
      initialFilters={effectiveFilters}
    />
  );
}

// Query parsing lives on the client so the listing and landing pages stay
// static/ISR: reading searchParams in a server component forced a fresh
// render (and Vercel CPU) on every view, crawlers included. The Suspense
// fallback is what gets prerendered: the unfiltered listing, or the landing
// preset. Filtered links (?activity=, ?age=, ?tab=all, ...) apply on
// hydration.
export default function CityEventsViewWithQuery(
  props: CityEventsViewWithQueryProps
) {
  const { baseFilters, ...viewProps } = props;
  return (
    <Suspense
      fallback={
        <CityEventsView
          {...viewProps}
          initialTab={baseFilters?.tab === 'all' ? 'all' : undefined}
          initialFilters={baseFilters}
        />
      }
    >
      <QueryFilteredView {...props} />
    </Suspense>
  );
}
