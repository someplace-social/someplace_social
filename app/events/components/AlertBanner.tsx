import Link from 'next/link';
import type { CityAlertBanner } from '../../lib/cities';
import styles from './AlertBanner.module.css';

export default function AlertBanner({ banner }: { banner?: CityAlertBanner }) {
  if (!banner) return null;

  return (
    <div className={styles.alertBanner} role="status">
      <div className={styles.alertBannerInner}>
        <span className={styles.alertBannerIcon} aria-hidden="true">
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="8" x2="12" y2="12" />
            <line x1="12" y1="16" x2="12.01" y2="16" />
          </svg>
        </span>
        <span className={styles.alertBannerText}>
          {banner.message}
          {banner.linkText && banner.linkHref ? (
            <>
              {' '}
              <Link href={banner.linkHref} className={styles.alertBannerLink}>
                {banner.linkText}
              </Link>
            </>
          ) : null}
        </span>
      </div>
    </div>
  );
}