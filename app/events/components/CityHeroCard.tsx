'use client';
import { formatIsoDateAttribute } from '../date-utils';
import styles from './CityHeroCard.module.css';

interface CityHeroCardProps {
  cityName: string;
  introTitle?: string;
  introDescription?: string;
  eventCount?: number;
  lastUpdated?: string | null;
  isLandingPage?: boolean;
}

export default function CityHeroCard({
  cityName,
  introTitle,
  introDescription,
  eventCount,
  lastUpdated,
  isLandingPage = false,
}: CityHeroCardProps) {
  const lastUpdatedIso = formatIsoDateAttribute(lastUpdated);
  const resolvedLead =
    introDescription ||
    `Regular community events, weekly activities, and recurring meetups all in one place. Find things to do including weekly meetups, classes, and fun stuff to do in ${cityName}.`;

  const metaBlock =
    (typeof eventCount === 'number' && eventCount > 0) || lastUpdated ? (
      <div
        className={`${styles.metaRow} ${
          isLandingPage ? styles.metaRowLanding : ''
        }`}
      >
        {typeof eventCount === 'number' && eventCount > 0 && (
          <span className={styles.metaSubtitle}>
            {eventCount} {eventCount === 1 ? 'Event & Activity' : 'Events & Activities'}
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
            <span className={styles.lastUpdatedLabel}>Last updated:</span>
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
          {introTitle || `${cityName} Community Listings`}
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