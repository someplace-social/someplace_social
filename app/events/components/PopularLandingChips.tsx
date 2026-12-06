'use client';
import Link from 'next/link';
import type { FilterLandingPageSummary } from '../filter-url-utils';
import styles from './PopularLandingChips.module.css';

interface PopularLandingChipsProps {
  citySlug: string;
  cityName: string;
  landingPages: FilterLandingPageSummary[];
  activeSlug?: string | null;
}

export default function PopularLandingChips({
  citySlug,
  cityName,
  landingPages,
  activeSlug = null,
}: PopularLandingChipsProps) {
  if (landingPages.length === 0) return null;

  return (
    <nav
      aria-label={`Popular ${cityName} categories`}
      className={styles.wrapper}
    >
      <span className={styles.label}>Popular</span>
      <div className={styles.list}>
        {activeSlug && (
          <Link
            href={`/${citySlug}/events`}
            className={`${styles.chip} ${styles.chipAll}`}
          >
            All {cityName} Events
          </Link>
        )}
        {landingPages.map((page) => {
          const isActive = activeSlug === page.slug;
          return (
            <Link
              key={page.slug}
              href={`/${citySlug}/events/${page.slug}`}
              className={`${styles.chip} ${isActive ? styles.chipActive : ''}`}
              aria-current={isActive ? 'page' : undefined}
            >
              {page.h1}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}