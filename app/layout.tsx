import type { Metadata, Viewport } from 'next';
import { Bricolage_Grotesque, Karla } from 'next/font/google';
import './globals.css';
import { Analytics } from '@vercel/analytics/next';
import ThemeScript from './components/ThemeScript';
import ServiceWorkerRegister from './components/ServiceWorkerRegister';

const bricolage = Bricolage_Grotesque({
  subsets: ['latin'],
  weight: ['500', '700', '800'],
  variable: '--font-bricolage',
  display: 'swap',
});

const karla = Karla({
  subsets: ['latin'],
  weight: ['400', '500', '700'],
  variable: '--font-karla',
  display: 'swap',
});

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#fff9ec' },
    { media: '(prefers-color-scheme: dark)', color: '#14120f' },
  ],
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
};

export const metadata: Metadata = {
  metadataBase: new URL('https://www.someplacesocial.org'),
  verification: {
    google: 'k7xwqHBg4GG2OywQRcjAMjWpeGoTFUnQBrwS8y0RA18',
  },
  title: {
    default: 'Someplace Social | Regular Things to Do, All in One Place',
    template: '%s | Someplace Social',
  },
  description:
    'Regular community events, weekly activities, and recurring meetups all in one place. Find things to do including traveler friendly language exchanges, free salsa classes, and more.',
  icons: {
    icon: '/icon.png',
    apple: '/apple-icon.png',
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  openGraph: {
    title: 'Someplace Social | Regular Things to Do, All in One Place',
    description:
      'Regular community events, weekly activities, and recurring meetups all in one place. Find things to do including traveler friendly language exchanges, free salsa classes, and more.',
    url: 'https://www.someplacesocial.org',
    siteName: 'Someplace Social',
    locale: 'en_US',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Someplace Social | Regular Things to Do, All in One Place',
    description:
      'Regular community events, weekly activities, and recurring meetups all in one place. Find things to do including traveler friendly language exchanges, free salsa classes, and more.',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${bricolage.variable} ${karla.variable}`} suppressHydrationWarning>
      <body>
        <ThemeScript />
        <ServiceWorkerRegister />
        {children}
        <Analytics />
      </body>
    </html>
  );
}