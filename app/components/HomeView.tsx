import Link from 'next/link';
import Header from './Header';
import Footer from './Footer';
import styles from '../Home.module.css';

interface HomeViewProps {
  h1?: string;
  intro?: string;
}

export default function HomeView({ h1, intro }: HomeViewProps) {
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
          <div className={styles.btns}>
            <Link
              href="/medellin-colombia/events"
              className={`${styles.btn} ${styles.btnPrimary}`}
            >
              Medellín
            </Link>
            <Link
              href="/fort-collins-colorado/events"
              className={`${styles.btn} ${styles.btnSecondary}`}
            >
              Fort Collins
            </Link>
            <Link
              href="/boulder-colorado/events"
              className={`${styles.btn} ${styles.btnSecondary}`}
            >
              Boulder
            </Link>
            <Link
              href="/denver-colorado/events"
              className={`${styles.btn} ${styles.btnSecondary}`}
            >
              Denver
            </Link>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}