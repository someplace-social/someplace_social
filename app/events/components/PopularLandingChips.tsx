'use client';
import Link from 'next/link';
import { type Lang, localizeHref, ui } from '../../lib/i18n';
import type { FilterLandingPageSummary } from '../filter-url-utils';
import styles from './PopularLandingChips.module.css';

interface PopularLandingChipsProps {
  citySlug: string;
  cityName: string;
  lang?: Lang;
  landingPages: FilterLandingPageSummary[];
  activeSlug?: string | null;
}

export default function PopularLandingChips({
  citySlug,
  cityName,
  lang = 'en',
  landingPages,
  activeSlug = null,
}: PopularLandingChipsProps) {
  if (landingPages.length === 0) return null;
  const t = ui(lang);

  return (
    <nav aria-label={t.chipsLabel(cityName)} className={styles.wrapper}>
      <span className={styles.label}>{t.chipsPopular}</span>
      <div className={styles.list}>
        {activeSlug && (
          <Link
            href={localizeHref(`/${citySlug}/events`, lang)}
            className={`${styles.chip} ${styles.chipAll}`}
          >
            {t.chipsAllCityEvents(cityName)}
          </Link>
        )}
        {landingPages.map((page) => {
          const isActive = activeSlug === page.slug;
          return (
            <Link
              key={page.slug}
              href={localizeHref(`/${citySlug}/events/${page.slug}`, lang)}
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