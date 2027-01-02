'use client';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { CityConfig } from '../lib/cities';
import {
  type Lang,
  cityHasSpanish,
  localizeHref,
  ui,
} from '../lib/i18n';
import ThemeToggle from './ThemeToggle';
import AlertBanner from '../events/components/AlertBanner';
import { holidayBannerActive } from '../lib/holidays';
import styles from './Header.module.css';

interface HeaderProps {
  city?: CityConfig;
  lang?: Lang;
}

export default function Header({ city, lang = 'en' }: HeaderProps) {
  const pathname = usePathname();
  const t = ui(lang);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [showHolidayBanner, setShowHolidayBanner] = useState(false);

  // Computed after mount so cached pages still get today's answer.
  // City pages use that city's country; site-wide pages show it when
  // either country's bigger holidays are on.
  useEffect(() => {
    setShowHolidayBanner(
      city
        ? holidayBannerActive(city.countryCode, city.timeZone)
        : holidayBannerActive('US', 'America/Denver') ||
            holidayBannerActive('CO', 'America/Bogota')
    );
  }, [city]);

  useEffect(() => {
    if (!mobileDrawerOpen) return;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setMobileDrawerOpen(false);
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [mobileDrawerOpen]);

  const eventsHref = city ? localizeHref(`/${city.slug}/events`, lang) : '';
  const aboutHref = city ? `/${city.slug}/about` : '/about';
  const contactHref = city ? `/${city.slug}/contact` : '/contact';
  const likedHref = lang === 'es' ? '/es/liked' : '/liked';
  const isLikedActive = Boolean(pathname && (pathname === '/liked' || pathname === '/es/liked'));

  const showLangToggle = Boolean(city && cityHasSpanish(city));
  const langToggleHref = !city
    ? ''
    : lang === 'en'
    ? pathname && pathname.startsWith(`/${city.slug}/events`)
      ? `/es${pathname}`
      : `/es/${city.slug}/events`
    : pathname && pathname.startsWith(`/es/${city.slug}/events`)
    ? pathname.slice(3)
    : `/${city.slug}/events`;

  const isEventsActive = Boolean(
    city &&
      pathname &&
      (pathname === eventsHref || pathname.startsWith(`${eventsHref}/`))
  );
  const isAboutActive = Boolean(
    pathname &&
      (city ? pathname === `/${city.slug}/about` : pathname === '/about')
  );
  const isContactActive = Boolean(
    pathname &&
      (city ? pathname === `/${city.slug}/contact` : pathname === '/contact')
  );

  return (
    <>
      <header className={styles.header}>
        <div className={styles.headerInner}>
          <div className={styles.brandCol}>
            <Link href="/" className={styles.brandLogoLink}>
              <Image
                src="/images/logo.svg"
                alt="Someplace Social"
                width={540}
                height={150}
                priority
                className={styles.logoImage}
              />
            </Link>
            {city && (
              <div className={styles.brandSubtitle}>{city.heroLocation}</div>
            )}
          </div>
          <nav className={styles.navDesktop} aria-label={t.primaryLabel}>
            {city && (
              <Link
                href={eventsHref}
                className={`${styles.navLink} ${
                  isEventsActive ? styles.navLinkActive : ''
                }`}
              >
                {t.navEvents}
              </Link>
            )}
            <Link
              href={aboutHref}
              className={`${styles.navLink} ${
                isAboutActive ? styles.navLinkActive : ''
              }`}
            >
              {t.navAbout}
            </Link>
            <Link
              href={contactHref}
              className={`${styles.navLink} ${
                isContactActive ? styles.navLinkActive : ''
              }`}
            >
              {t.navContact}
            </Link>
            <Link
              href={likedHref}
              className={`${styles.navLink} ${
                isLikedActive ? styles.navLinkActive : ''
              }`}
            >
              <span aria-hidden="true" style={{ color: 'var(--accent)' }}>♥</span>{' '}
              {t.navLiked}
            </Link>
            {showLangToggle && (
              <Link href={langToggleHref} className={styles.navLink}>
                {t.otherLangLabel}
              </Link>
            )}
            <ThemeToggle />
          </nav>
          <div className={styles.navMobileActions}>
            <button
              type="button"
              className={styles.hamburgerBtn}
              aria-label={t.openMenu}
              onClick={() => setMobileDrawerOpen(true)}
            >
              <svg
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
              >
                <path d="M4 7h16M4 12h16M4 17h16" />
              </svg>
            </button>
          </div>
        </div>
      </header>
      {showHolidayBanner && (
        <AlertBanner
          banner={{
            message:
              lang === 'es'
                ? 'Los festivos pueden afectar estos eventos. Confirma antes de ir.'
                : 'Holidays may affect these events. Check before you go.',
          }}
        />
      )}
      {mobileDrawerOpen && (
        <div
          className={styles.drawerBackdrop}
          onClick={() => setMobileDrawerOpen(false)}
        >
          <div
            className={styles.drawer}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label={t.navMenuLabel}
          >
            <div className={styles.drawerHeader}>
              <div className={styles.drawerTitle}>Someplace Social</div>
              <button
                type="button"
                className={styles.drawerCloseBtn}
                aria-label={t.closeMenu}
                onClick={() => setMobileDrawerOpen(false)}
              >
                ✕
              </button>
            </div>
            <div className={styles.drawerSectionTitle}>{t.navigation}</div>
            <div className={styles.drawerNavLinks}>
              {city ? (
                <Link
                  href={eventsHref}
                  className={`${styles.drawerNavLink} ${
                    isEventsActive ? styles.drawerNavLinkActive : ''
                  }`}
                  onClick={() => setMobileDrawerOpen(false)}
                >
                  {t.navEvents}
                </Link>
              ) : (
                <Link
                  href="/"
                  className={`${styles.drawerNavLink} ${
                    pathname === '/' ? styles.drawerNavLinkActive : ''
                  }`}
                  onClick={() => setMobileDrawerOpen(false)}
                >
                  {t.navHome}
                </Link>
              )}
              <Link
                href={aboutHref}
                className={`${styles.drawerNavLink} ${
                  isAboutActive ? styles.drawerNavLinkActive : ''
                }`}
                onClick={() => setMobileDrawerOpen(false)}
              >
                {t.navAbout}
              </Link>
              <Link
                href={contactHref}
                className={`${styles.drawerNavLink} ${
                  isContactActive ? styles.drawerNavLinkActive : ''
                }`}
                onClick={() => setMobileDrawerOpen(false)}
              >
                {t.navContact}
              </Link>
              <Link
                href={likedHref}
                className={`${styles.drawerNavLink} ${
                  isLikedActive ? styles.drawerNavLinkActive : ''
                }`}
                onClick={() => setMobileDrawerOpen(false)}
              >
                <span aria-hidden="true" style={{ color: 'var(--accent)' }}>♥</span>{' '}
                {t.navLiked}
              </Link>
              {showLangToggle && (
                <Link
                  href={langToggleHref}
                  className={styles.drawerNavLink}
                  onClick={() => setMobileDrawerOpen(false)}
                >
                  {t.otherLangLabel}
                </Link>
              )}
            </div>
            <div className={styles.drawerSectionTitle}>{t.preferences}</div>
            <div className={styles.drawerNavLinks}>
              <ThemeToggle showLabel />
            </div>
          </div>
        </div>
      )}
    </>
  );
}