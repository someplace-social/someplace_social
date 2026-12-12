import Link from 'next/link';
import Header from './Header';
import Footer from './Footer';
import styles from '../Home.module.css';

export interface HomeCity {
  slug: string;
  name: string;
  region: string;
  eventCount?: number;
}

interface HomeViewProps {
  h1?: string;
  intro?: string;
  cities: HomeCity[];
}

export default function HomeView({ h1, intro, cities }: HomeViewProps) {
  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <Header />
      <main className={styles.page} style={{ flex: 1 }}>
        <section className={styles.hero}>
          <p className={styles.tag}>Free. No ads. Updated every week</p>
          <h1 className={styles.heroTitle}>
            {h1 || 'Regular things to do, all in one place.'}
          </h1>
          <p className={styles.lead}>
            {intro ||
              'Find weekly stuff to do happening near you. Trivia, dance lessons, board games, language practice, open mics, book clubs, arts, comedy, karaoke, and more.'}
          </p>
          <div className={styles.cityGrid}>
            {cities.map((city) => (
              <Link
                key={city.slug}
                href={`/${city.slug}/events`}
                className={styles.cityCard}
              >
                <span className={styles.cityName}>{city.name}</span>
                <span className={styles.cityMeta}>
                  {city.region}
                  {city.eventCount
                    ? ` · ${city.eventCount} events`
                    : ''}
                </span>
              </Link>
            ))}
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
