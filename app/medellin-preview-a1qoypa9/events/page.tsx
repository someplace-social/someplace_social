import type { Metadata } from 'next';
import {
  CityEventsRoutePage,
  cityEventsMetadata,
} from '../../events/CityEventsRoute';

// Medellín (Custom) lists one-time events added the same day, so this
// route revalidates every 15 minutes instead of the 8-hour city default.
// Static segment wins over app/[city]/events for this slug; delete this
// folder with the rest of the Custom test page.
export const revalidate = 900;

export async function generateMetadata(): Promise<Metadata> {
  return cityEventsMetadata('medellin-preview-a1qoypa9', 'en');
}

export default async function MedellinCustomEventsPage() {
  return (
    <CityEventsRoutePage
      citySlug="medellin-preview-a1qoypa9"
      lang="en"
    />
  );
}
