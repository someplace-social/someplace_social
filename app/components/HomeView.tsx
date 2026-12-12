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
  const groups: { region: string; cities: HomeCity[] }[] = [];
  for (const city of cities) {
    const group = groups.find((g) => g.region === city.region);
    if (group) group.cities.push(city);
    else groups.push({ region: city.region, cities: [city] });
  }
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
          <div className={styles.cityGroups}>
            {groups.map((group) => (
              <div key={group.region} className={styles.cityGroup}>
                <p className={styles.cityGroupLabel}>{group.region}</p>
                <ul className={styles.cityList}>
                  {group.cities.map((city) => (
                    <li key={city.slug}>
                      <Link
                        href={`/${city.slug}/events`}
                        className={styles.cityRow}
                      >
                        <span className={styles.cityName}>{city.name}</span>
                        {city.eventCount ? (
                          <span className={styles.cityCount}>
                            {city.eventCount} events
                          </span>
                        ) : null}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
