'use client';
import { type Lang, ui } from '../../lib/i18n';
import { formatIsoDateAttribute } from '../date-utils';
import styles from './CityHeroCard.module.css';

interface CityHeroCardProps {
  cityName: string;
  lang?: Lang;
  introTitle?: string;
  introDescription?: string;
  eventCount?: number;
  lastUpdated?: string | null;
  isLandingPage?: boolean;
}

export default function CityHeroCard({
  cityName,
  lang = 'en',
  introTitle,
  introDescription,
  eventCount,
  lastUpdated,
  isLandingPage = false,
}: CityHeroCardProps) {
  const t = ui(lang);
  const lastUpdatedIso = formatIsoDateAttribute(lastUpdated);
  const resolvedLead = introDescription || t.heroFallbackLead(cityName);

  const metaBlock =
    (typeof eventCount === 'number' && eventCount > 0) || lastUpdated ? (
      <div
        className={`${styles.metaRow} ${
          isLandingPage ? styles.metaRowLanding : ''
        }`}
      >
        {typeof eventCount === 'number' && eventCount > 0 && (
          <span className={styles.metaSubtitle}>
            {eventCount} {eventCount === 1 ? t.heroEventSingular : t.heroEventsPlural}
          </span>
        )}
        {lastUpdated && (
          <div className={styles.lastUpdatedBadge}>
            <svg
              className={styles.lastUpdatedIcon}
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="9" />
              <path d="M9 12.5l2 2 4-4.5" />
            </svg>
            <span className={styles.lastUpdatedLabel}>{t.heroLastUpdated}</span>
            <time
              dateTime={lastUpdatedIso ?? undefined}
              className={styles.lastUpdatedDate}
            >
              {lastUpdated}
            </time>
          </div>
        )}
      </div>
    ) : null;

  return (
    <section
      className={`${styles.heroCard} ${
        isLandingPage ? styles.heroCardLanding : ''
      }`}
      aria-labelledby="city-intro-heading"
    >
      <div className={styles.titleCol}>
        <p className={styles.eyebrow}>
          {isLandingPage ? `Someplace Social · ${cityName}` : 'Someplace Social'}
        </p>
        <h1 id="city-intro-heading" className={styles.title}>
          {introTitle || t.heroFallbackTitle(cityName)}
        </h1>
        {isLandingPage ? (
          <>
            <p className={`${styles.lead} ${styles.leadUnderTitle}`}>
              {resolvedLead}
            </p>
            {metaBlock}
          </>
        ) : (
          metaBlock
        )}
      </div>
      {!isLandingPage && (
        <div className={styles.descCol}>
          <p className={styles.lead}>{resolvedLead}</p>
        </div>
      )}
    </section>
  );
}